"""起動コマンド: uvicorn backend.app:app --host 127.0.0.1 --no-proxy-headers"""

import os
import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from . import database, records, summary
from .access import check_write, owner_for

DEFAULT_DB = Path(__file__).parent / "data" / "household.db"


def create_app(database_path: str | Path | None = None) -> FastAPI:
    token = os.environ.get("HOUSEHOLD_API_TOKEN")
    path = Path(database_path or os.environ.get("HOUSEHOLD_DB_PATH", DEFAULT_DB))

    @asynccontextmanager
    async def lifespan(app):
        database.initialize(path)
        yield

    api = FastAPI(
        title="家計簿 API",
        lifespan=lifespan,
        openapi_url=None if token else "/openapi.json",
    )
    api.state.database_path = path

    @api.middleware("http")
    async def access(request: Request, call_next):
        try:
            request.state.owner_id = owner_for(request, token)
            if request.method not in {"GET", "HEAD"}:
                check_write(request)
        except HTTPException as exc:
            response = JSONResponse({"error": exc.detail}, status_code=exc.status_code)
        else:
            response = await call_next(request)
        response.headers["Cache-Control"] = "private, no-store"
        return response

    @api.exception_handler(HTTPException)
    async def api_error(request, exc):
        return JSONResponse({"error": exc.detail}, status_code=exc.status_code)

    @api.exception_handler(RequestValidationError)
    async def invalid_input(request, exc):
        field = exc.errors()[0]["loc"]
        if "month" in field:
            message = "年月はYYYY-MM形式で指定してください。"
        elif "record_id" in field:
            message = "明細番号が正しくありません。"
        else:
            message = "日付・種別・カテゴリ・金額・メモの入力を確認してください。"
        return JSONResponse({"error": message}, status_code=400)

    @api.exception_handler(sqlite3.Error)
    async def database_error(request, exc):
        return JSONResponse({"error": "データベースを利用できません。"}, status_code=500)

    api.include_router(records.router, prefix="/api")
    api.include_router(summary.router, prefix="/api")
    return api


app = create_app()
