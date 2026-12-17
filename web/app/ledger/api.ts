import { makeCsv } from "../../lib/csv";
import type { Entry, Ledger, Totals } from "./model";

export async function request<T>(url: string, method = "GET", payload?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/" + url, {
    method, signal, cache: "no-store",
    headers: payload ? { "Content-Type": "application/json" } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("接続を確認し、ページを再読み込みしてください。");
  }
  if (!response.ok) {
    const data = await response.json() as { error?: string };
    throw new Error(data.error || "処理に失敗しました。もう一度お試しください。");
  }
  return response.json() as Promise<T>;
}

export async function loadMonth(month: string, signal: AbortSignal): Promise<Ledger> {
  const [entries, summary] = await Promise.all([
    request<{ records: Entry[]; hasRecords: boolean }>("records?month=" + month, "GET", undefined, signal),
    request<{ months: Totals[] }>("summary?month=" + month, "GET", undefined, signal),
  ]);
  return { ...entries, ...summary };
}

export async function exportCsv() {
  const { records } = await request<{ records: Entry[] }>("records");
  const blob = new Blob([makeCsv(records.reverse())], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.download = "records.csv";
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
