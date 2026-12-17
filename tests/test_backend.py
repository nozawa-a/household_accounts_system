import os
import tempfile
import unittest
from importlib.util import find_spec
from pathlib import Path
from unittest.mock import patch

if not find_spec("fastapi") or not (find_spec("httpx") or find_spec("httpx2")):
    raise unittest.SkipTest("Web APIのテストにはFastAPIとHTTPクライアントが必要です。")

from fastapi.testclient import TestClient

from backend.app import create_app


EXPENSE = {
    "date": "2026-12-31",
    "type": "expense",
    "category": "食費",
    "amount": 1200,
    "memo": "昼食\nコーヒー",
}


class BackendTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db = Path(tmp.name) / "test.db"

    def client(self, token=None, host="127.0.0.1"):
        with patch.dict(os.environ):
            os.environ.pop("HOUSEHOLD_API_TOKEN", None)
            if token:
                os.environ["HOUSEHOLD_API_TOKEN"] = token
            app = create_app(self.db)
        return TestClient(app, base_url="http://127.0.0.1", client=(host, 50000))

    def test_create_persist_update_and_delete(self):
        with self.client() as client:
            response = client.post("/api/records", json=EXPENSE)
            self.assertEqual(response.status_code, 201)
            self.assertIn("no-store", response.headers["Cache-Control"])
            record = response.json()["record"]
            self.assertNotIn("owner_id", record)
            self.assertRegex(record["created_at"], r"^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$")
            self.assertEqual(record["memo"], EXPENSE["memo"])

        with self.client() as client:
            self.assertEqual(client.get("/api/records").json()["records"], [record])
            path = f"/api/records/{record['id']}"
            changes = {"date": "2027-01-01", "amount": 1500, "memo": "朝食"}
            updated = client.put(path, json={**EXPENSE, **changes}).json()["record"]
            self.assertEqual(updated, {**record, **changes})
            self.assertEqual(
                client.get("/api/records?month=2026-12").json(),
                {"records": [], "hasRecords": True},
            )
            self.assertEqual(client.delete(path).json(), {"ok": True})
            self.assertEqual(client.delete(path).status_code, 404)
            self.assertFalse(client.get("/api/records").json()["hasRecords"])

    def test_summary_spans_years_and_includes_empty_months(self):
        with self.client() as client:
            for changes in [
                {"date": "2026-01-31"},
                {},
                {"amount": 800},
                {"type": "income", "amount": 50000},
                {"date": "2027-01-01", "amount": 350},
                {"date": "2027-02-01"},
            ]:
                client.post("/api/records", json={**EXPENSE, **changes}).raise_for_status()

            months = client.get("/api/summary?month=2027-01").json()["months"]
            self.assertEqual(len(months), 12)
            self.assertEqual(months[0], {"month": "2026-02", "income": 0, "expense": 0})
            self.assertEqual(months[-2], {"month": "2026-12", "income": 50000, "expense": 2000})
            self.assertEqual(months[-1], {"month": "2027-01", "income": 0, "expense": 350})
            rows = client.get("/api/records?month=2026-12").json()["records"]
            self.assertEqual([r["amount"] for r in rows], [50000, 800, 1200])

    def test_invalid_inputs_leave_database_empty(self):
        with self.client() as client:
            for changes in [
                {"date": "2026-02-29"}, {"date": "2026-2-01"}, {"type": "gift"},
                {"amount": 0}, {"amount": -1}, {"amount": 1.5}, {"amount": True},
                {"amount": 1_000_000_000}, {"category": "   "}, {"memo": "あ" * 2001},
                {"created_at": "2026-01-01 00:00:00"}, {"owner_id": "other"},
            ]:
                with self.subTest(changes=str(changes)[:40]):
                    response = client.post("/api/records", json={**EXPENSE, **changes})
                    self.assertEqual(response.status_code, 400)
                    self.assertTrue(response.json()["error"])
            for path in ["/api/records?month=2026-00", "/api/summary?month=2026-13"]:
                self.assertEqual(client.get(path).status_code, 400)
            self.assertEqual(client.get("/api/records").json()["records"], [])

    def test_import_is_atomic_and_preserves_duplicates_and_timestamps(self):
        old = {**EXPENSE, "created_at": "2020-03-04 12:34:56"}
        with self.client() as client:
            for rows in [[], [old, {**EXPENSE, "amount": -1}], [old] * 501]:
                invalid = client.post("/api/import", json={"records": rows})
                self.assertEqual(invalid.status_code, 400)
            self.assertFalse(client.get("/api/records").json()["hasRecords"])

            data = {"records": [EXPENSE, old, old]}
            result = client.post("/api/import", json=data)
            self.assertEqual(result.status_code, 201)
            self.assertEqual(result.json()["count"], 3)
            self.assertEqual(client.post("/api/import", json=data).status_code, 409)
            rows = client.get("/api/records").json()["records"]
            self.assertEqual([r["created_at"] for r in rows], [old["created_at"]] * 2 + [""])
            updated = client.put(f"/api/records/{rows[0]['id']}", json=EXPENSE)
            self.assertEqual(updated.json()["record"]["created_at"], old["created_at"])

    def test_local_api_rejects_nonlocal_and_cross_site_requests(self):
        with self.client(host="192.0.2.5") as client:
            self.assertEqual(client.get("/api/records").status_code, 403)
        with self.client() as client:
            for headers in [
                {"Host": "example.com"}, {"X-Forwarded-For": "127.0.0.1"},
                {"Origin": "https://example.com"}, {"Sec-Fetch-Site": "cross-site"},
            ]:
                response = client.post("/api/records", headers=headers, json=EXPENSE)
                self.assertEqual(response.status_code, 403)
            self.assertEqual(client.post("/api/records", content="{}").status_code, 415)
            self.assertFalse(client.get("/api/records").json()["hasRecords"])

    def test_authenticated_api_isolates_owners(self):
        token = "a" * 48
        with self.client(token=token) as client:
            self.assertEqual(client.get("/api/records").status_code, 401)
            client.headers["Authorization"] = "Bearer invalid"
            self.assertEqual(client.get("/api/records").status_code, 401)
            client.headers["Authorization"] = f"Bearer {token}"
            self.assertEqual(client.get("/api/records").status_code, 403)
            client.headers["X-Owner-Id"] = "user-a"
            record = client.post("/api/records", json=EXPENSE).json()["record"]
            path = f"/api/records/{record['id']}"

            client.headers["X-Owner-Id"] = "user-b"
            self.assertFalse(client.get("/api/records").json()["hasRecords"])
            months = client.get("/api/summary?month=2026-12").json()["months"]
            self.assertEqual(months[-1]["expense"], 0)
            self.assertEqual(client.put(path, json=EXPENSE).status_code, 404)
            self.assertEqual(client.delete(path).status_code, 404)
            imported = client.post("/api/import", json={"records": [EXPENSE]})
            self.assertEqual(imported.status_code, 201)
            client.headers["X-Owner-Id"] = "user-a"
            self.assertEqual(client.get("/api/records").json()["records"], [record])
