"""取引日をもとに月ごとの収支を集計する。"""

from fastapi import APIRouter, Request

from .database import connect
from .models import Month

router = APIRouter(tags=["集計"])


def last_twelve_months(month: str) -> list[str]:
    year, number = map(int, month.split("-"))
    end = year * 12 + number - 1
    return [f"{i // 12:04d}-{i % 12 + 1:02d}" for i in range(end - 11, end + 1)]


@router.get("/summary")
def monthly_summary(request: Request, month: Month):
    """指定月を含む直近12か月を、明細がない月も含めて古い順に返す。"""
    period = last_twelve_months(month)
    with connect(request.app.state.database_path) as db:
        rows = db.execute(
            """SELECT substr(date, 1, 7) AS month,
                      SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
                      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
               FROM records
               WHERE owner_id = ? AND date BETWEEN ? AND ?
               GROUP BY month""",
            (request.state.owner_id, period[0] + "-01", month + "-31"),
        ).fetchall()
    totals = {row["month"]: dict(row) for row in rows}
    return {"months": [totals.get(key, {"month": key, "income": 0, "expense": 0}) for key in period]}
