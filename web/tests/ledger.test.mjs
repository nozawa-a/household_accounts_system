import assert from "node:assert/strict";
import test from "node:test";
import { breakdown, shiftMonth, yen } from "../app/ledger/model.ts";

test("月送りで年をまたいでも年月の形式を維持する", () => {
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2025-12", 1), "2026-01");
});

test("同じ名前のカテゴリでも収入と支出を分けて金額順に並べる", () => {
  const entries = [
    { category: "食費", type: "expense", amount: 200 },
    { category: "交通費", type: "expense", amount: 250 },
    { category: "食費", type: "expense", amount: 300 },
    { category: "食費", type: "income", amount: 400 },
  ];
  assert.deepEqual(breakdown(entries, "expense"), [["食費", 500], ["交通費", 250]]);
  assert.deepEqual(breakdown(entries, "income"), [["食費", 400]]);
  assert.deepEqual(breakdown([], "expense"), []);
  assert.equal(yen(-12000), "−¥12,000");
});
