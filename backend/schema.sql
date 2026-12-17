CREATE TABLE IF NOT EXISTS records (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id   TEXT NOT NULL,
    date       TEXT NOT NULL CHECK (date(date, '+0 days') IS date AND date >= '0001-01-01'),
    type       TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    category   TEXT NOT NULL CHECK (length(trim(category)) BETWEEN 1 AND 50),
    amount     INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount BETWEEN 1 AND 999999999),
    memo       TEXT NOT NULL DEFAULT '' CHECK (length(memo) <= 2000),
    created_at TEXT NOT NULL DEFAULT (datetime('now', '+9 hours'))
);

CREATE INDEX IF NOT EXISTS records_owner_date ON records (owner_id, date, id);
