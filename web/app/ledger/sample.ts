import { shiftMonth, type Entry, type Ledger } from "./model";

// Only displayed for an empty account. No sample is submitted to the API.
export function exampleLedger(month: string, today: string): Ledger {
  const entries: Array<[number, string, number, string]> = [
    [0, "食費", 3280, "スーパーで買い物"],
    [0, "交通費", 2000, "ICカードにチャージ"],
    [1, "娯楽費", 1800, "映画"],
    [2, "日用品", 2450, "洗剤・キッチン用品"],
    [3, "食費", 1200, "ランチ"],
    [4, "副収入", -28000, "デザイン制作"],
    [5, "食費", 37200, "食材・外食"],
    [6, "光熱費", 14300, "電気・ガス・水道"],
    [7, "交通費", 10600, "通勤定期"],
    [8, "娯楽費", 18800, "旅行"],
    [9, "日用品", 13570, "生活用品"],
    [10, "住居費", 82000, "家賃"],
    [11, "給与", -320000, "給与振込"],
  ];
  const latestDay = month === today.slice(0, 7) ? Number(today.slice(-2)) : 26;
  const records: Entry[] = entries.map(([daysAgo, category, value, memo], i) => ({
    id: i, date: month + "-" + String(Math.max(1, latestDay - daysAgo)).padStart(2, "0"),
    category, memo, type: value < 0 ? "income" : "expense", amount: Math.abs(value), created_at: "",
  }));
  const expense = records.reduce((total, r) => total + (r.type === "expense" ? r.amount : 0), 0);
  const history = [
    [280000, 188200], [320000, 202000], [306000, 224000],
    [350000, 232000], [330000, 167000], [322000, 199000],
    [290000, 178200], [324000, 214400], [305000, 187300],
    [362000, 249620], [330000, 222800], [348000, expense],
  ];
  return {
    records, hasRecords: false,
    months: history.map(([income, expense], i) => ({ month: shiftMonth(month, i - 11), income, expense })),
  };
}
