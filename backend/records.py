"""明細の一覧、登録、更新、削除、初回の一括取り込み。"""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Request

from .database import connect
from .models import ImportRequest, Month, RecordInput

router = APIRouter(tags=["明細"])
COLUMNS = "id, date, type, category, amount, memo, created_at"
RecordId = Annotated[int, Path(ge=1, le=2**63 - 1)]


@router.get("/records")
def list_records(request: Request, month: Month | None = None):
    """年月を省略した場合はCSV出力用に全件を返す。"""
    owner = request.state.owner_id
    sql = f"SELECT {COLUMNS} FROM records WHERE owner_id = ?"
    params = [owner]
    if month is not None:
        sql += " AND date BETWEEN ? AND ?"
        params.extend([month + "-01", month + "-31"])

    with connect(request.app.state.database_path) as db:
        rows = db.execute(sql + " ORDER BY date DESC, id DESC", params).fetchall()
        has_records = bool(rows)
        if not rows and month:
            has_records = db.execute(
                "SELECT 1 FROM records WHERE owner_id = ? LIMIT 1", (owner,)
            ).fetchone() is not None
    return {"records": [dict(row) for row in rows], "hasRecords": has_records}


@router.post("/records", status_code=201)
def add_record(request: Request, record: RecordInput):
    params = record.model_dump() | {"owner": request.state.owner_id}
    with connect(request.app.state.database_path) as db:
        row = db.execute(
            f"""INSERT INTO records (owner_id, date, type, category, amount, memo)
                VALUES (:owner, :date, :type, :category, :amount, :memo)
                RETURNING {COLUMNS}""",
            params,
        ).fetchone()
    return {"record": dict(row)}


@router.put("/records/{record_id}")
def edit_record(request: Request, record_id: RecordId, record: RecordInput):
    params = record.model_dump() | {"owner": request.state.owner_id, "id": record_id}
    with connect(request.app.state.database_path) as db:
        row = db.execute(
            f"""UPDATE records
                SET date = :date, type = :type, category = :category, amount = :amount, memo = :memo
                WHERE owner_id = :owner AND id = :id
                RETURNING {COLUMNS}""",
            params,
        ).fetchone()
    if not row:
        raise HTTPException(404, "明細が見つかりません。")
    return {"record": dict(row)}


@router.delete("/records/{record_id}")
def delete_record(request: Request, record_id: RecordId):
    with connect(request.app.state.database_path) as db:
        deleted = db.execute(
            "DELETE FROM records WHERE owner_id = ? AND id = ?",
            (request.state.owner_id, record_id),
        ).rowcount
    if not deleted:
        raise HTTPException(404, "明細が見つかりません。")
    return {"ok": True}


@router.post("/import", status_code=201)
def import_records(request: Request, data: ImportRequest):
    """他の端末での同時操作による二重登録を防ぐため、確認前に書き込みロックを取得する。"""
    owner = request.state.owner_id
    with connect(request.app.state.database_path) as db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM records WHERE owner_id = ? LIMIT 1", (owner,)).fetchone():
            raise HTTPException(409, "明細がすでに登録されているため取り込めません。")
        db.executemany(
            """INSERT INTO records (owner_id, date, type, category, amount, memo, created_at)
               VALUES (:owner, :date, :type, :category, :amount, :memo, :created_at)""",
            (row.model_dump() | {"owner": owner} for row in data.records),
        )
    return {"count": len(data.records)}
