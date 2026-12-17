export type Entry = {
  id: number;
  date: string;
  type: "income" | "expense";
  category: string;
  amount: number;
  memo: string;
  created_at: string;
};
export type Draft = Omit<Entry, "id" | "created_at">;
export type Totals = { month: string; income: number; expense: number };
export type Ledger = { records: Entry[]; months: Totals[]; hasRecords: boolean };

export const categories = ["食費", "住居費", "日用品", "交通費", "娯楽費", "光熱費", "通信費", "医療費", "その他"];
export const incomes = ["給与", "副収入", "賞与", "その他"];
export const yen = (amount: number) => (amount < 0 ? "−" : "") + "¥" + Math.abs(amount).toLocaleString("ja-JP");

export function shiftMonth(month: string, offset: number) {
  const [year, n] = month.split("-").map(Number);
  const index = year * 12 + n - 1 + offset;
  return String(Math.floor(index / 12)).padStart(4, "0") + "-" + String(index % 12 + 1).padStart(2, "0");
}

export const monthTitle = (month: string) => month.slice(0, 4) + "年" + Number(month.slice(5)) + "月";

export function breakdown(entries: Entry[], type: Entry["type"]) {
  const totals = new Map<string, number>();
  for (const row of entries) {
    if (row.type === type) totals.set(row.category, (totals.get(row.category) || 0) + row.amount);
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}
