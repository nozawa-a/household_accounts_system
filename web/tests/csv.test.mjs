import assert from "node:assert/strict";
import test from "node:test";
import { makeCsv, parseCsv } from "../lib/csv.ts";

const legacy = "date,type,category,amount,memo";
const header = legacy + ",created_at";
const expense = {
  date: "2026-06-03",
  type: "expense",
  category: "食費",
  amount: 800,
  memo: "",
};

test("exports the records header, quoted fields and CRLF without a BOM", () => {
  const row = {
    ...expense,
    category: "食費,外食",
    memo: ' 「お店」"A"\r\n2行目\n3行目 ',
    created_at: "2026-06-11 10:00:00",
  };
  const csv = makeCsv([row, expense]);
  assert.equal(
    csv,
    header + '\r\n2026-06-03,expense,"食費,外食",800," 「お店」""A""\r\n2行目\n3行目 ",2026-06-11 10:00:00\r\n' +
      "2026-06-03,expense,食費,800,,\r\n",
  );
  assert.deepEqual(parseCsv(csv), [row, expense]);
});

test("accepts a BOM, reordered legacy columns and blank categories", () => {
  const csv = "\uFEFFmemo,category,date,type,amount\n\n給料,,2026-06-03,income,800";
  assert.deepEqual(parseCsv(csv), [
    { ...expense, type: "income", category: "未分類", memo: "給料" },
  ]);
  assert.deepEqual(parseCsv(legacy + "\r2026-06-03,expense,食費,800,"), [expense]);
});

test("rejects missing, duplicate and unknown columns and empty files", () => {
  for (const line of ["", "date,type,amount,memo", legacy + ",memo", legacy + ",extra"]) {
    assert.throws(() => parseCsv(line), /ヘッダー/);
  }
  assert.throws(() => parseCsv(makeCsv([])), /明細がありません/);
  assert.throws(() => parseCsv(header + "\n2026-06-03,expense,食費,800,"), /2行目.*列数/);
});

test("reports the physical line even after a quoted multiline memo", () => {
  const start = legacy + '\n2026-06-03,expense,食費,800,"a\nb"\n';
  for (const memo of ['"末尾', '途"中', '"完了"残り']) {
    assert.throws(() => parseCsv(start + "2026-06-04,income,給料,10," + memo), /4行目.*引用符/);
  }
  assert.throws(() => parseCsv(start + "2026-06-04,other,給料,10,"), /4行目.*種別/);
  for (const amount of ["", "0", "-5", "1.5", "1e3", "9007199254740993"]) {
    assert.throws(() => parseCsv(start + `2026-06-04,income,給料,${amount},`), /4行目.*金額/);
  }
});

test("preserves duplicate records and enforces the 500-row import limit", () => {
  const rows = Array(500).fill(expense);
  assert.deepEqual(parseCsv(makeCsv(rows)), rows);
  assert.throws(() => parseCsv(makeCsv([...rows, expense])), /500件/);
});
