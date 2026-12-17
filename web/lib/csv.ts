export type ImportRow = {
  date: string;
  type: "income" | "expense";
  category: string;
  amount: number;
  memo: string;
  created_at?: string;
};

const columns = ["date", "type", "category", "amount", "memo", "created_at"] as const;

function* csvRows(text: string) {
  // Match one field at the current offset, including its delimiter. Quoted
  // fields can contain commas, doubled quotes and embedded line breaks.
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n?|\n|$)/y;
  let line = 1;
  while (field.lastIndex < text.length) {
    const start = line;
    const cells: string[] = [];
    while (true) {
      const match = field.exec(text);
      if (!match) throw new Error(`CSVの${line}行目の引用符が正しくありません。`);
      const [raw, quoted, plain, delimiter] = match;
      cells.push(plain ?? quoted.replace(/""/g, '"'));
      line += raw.match(/\r\n?|\n/g)?.length ?? 0;
      if (delimiter !== ",") break;
      if (cells.length >= columns.length) {
        throw new Error(`CSVの${start}行目の列数が多すぎます。`);
      }
    }
    if (cells.length > 1 || cells[0]) yield { line: start, cells };
  }
}

export function parseCsv(text: string): ImportRow[] {
  const data = csvRows(text.replace(/^\uFEFF/, ""));
  const header = data.next().value?.cells ?? [];
  const expected = columns.filter((key) => key !== "created_at" || header.includes(key));
  if (header.length !== expected.length || !expected.every((key) => header.includes(key))) {
    throw new Error(`CSVのヘッダーは ${columns.join(",")} です。created_at は省略できます。`);
  }

  const rows: ImportRow[] = [];
  for (const { line, cells } of data) {
    if (rows.length === 500) throw new Error("一度に取り込める明細は500件までです。");
    const error = (message: string) => new Error(`CSVの${line}行目：${message}`);
    if (cells.length !== header.length) throw error("ヘッダーと列数が一致しません。");
    const get = (key: keyof ImportRow) => cells[header.indexOf(key)] ?? "";
    const type = get("type").trim();
    if (type !== "income" && type !== "expense") {
      throw error("種別は income または expense で指定してください。");
    }
    const value = get("amount").trim();
    const amount = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(amount) || amount < 1) {
      throw error("金額は1円以上の整数で指定してください。");
    }
    const created_at = get("created_at").trim();
    rows.push({
      date: get("date").trim(),
      type,
      category: get("category").trim() || "未分類",
      amount,
      memo: get("memo"),
      ...(created_at && { created_at }),
    });
  }
  if (!rows.length) throw new Error("CSVに取り込める明細がありません。");
  return rows;
}

function encodeField(value: string | number = ""): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function makeCsv(rows: ImportRow[]): string {
  const lines = rows.map((row) => columns.map((key) => encodeField(row[key])).join(","));
  return [columns.join(","), ...lines, ""].join("\r\n");
}
