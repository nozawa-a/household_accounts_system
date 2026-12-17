"""接続はリクエスト間で共有せず、処理が成功したときだけコミットする。"""

import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path


@contextmanager
def connect(path: Path):
    with closing(sqlite3.connect(path)) as db, db:
        db.row_factory = sqlite3.Row
        yield db


def initialize(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    schema = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")
    with connect(path) as db:
        db.executescript(schema)
