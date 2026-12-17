import { useState } from "react";
import {
  Banknote, BriefcaseBusiness, Bus, ChevronDown, Coffee, Gamepad2, House, NotebookText,
  Pencil, Search, ShoppingBasket, Smartphone, Stethoscope, Utensils, Zap, type LucideIcon,
} from "lucide-react";
import { yen, type Entry } from "./model";

const categoryIcons = new Map<string, [LucideIcon, string]>([
  ["食費", [Utensils, "#ee8728"]], ["交通費", [Bus, "#426eea"]], ["住居費", [House, "#5375e6"]],
  ["日用品", [ShoppingBasket, "#9e67e6"]], ["娯楽費", [Gamepad2, "#ed648e"]], ["光熱費", [Zap, "#cf841c"]],
  ["通信費", [Smartphone, "#4683cb"]], ["医療費", [Stethoscope, "#e26966"]], ["カフェ", [Coffee, "#b27347"]],
  ["給与", [BriefcaseBusiness, "#159571"]], ["給料", [BriefcaseBusiness, "#159571"]],
]);

function CategoryIcon({ entry }: {entry: Entry}) {
  const [Icon, color] = categoryIcons.get(entry.category) ||
    (entry.type === "income" ? [Banknote, "#159571"] : [NotebookText, "#74809a"]);
  return <span className="category-icon" style={{color, background: color + "19"}}><Icon size={18} /></span>;
}

function shortDate(date: string) {
  const d = new Date(date + "T00:00:00");
  return (d.getMonth() + 1) + "月" + d.getDate() + "日（" + "日月火水木金土"[d.getDay()] + "）";
}

type Props = { entries: Entry[]; sample: boolean; onShowAll?: () => void; onEdit: (entry: Entry) => void };

export default function Records({ entries, sample, onShowAll, onEdit }: Props) {
  const [keyword, setKeyword] = useState("");
  const [kind, setKind] = useState("");
  const [limit, setLimit] = useState(30);
  const query = keyword.trim().toLowerCase();
  const rows = onShowAll ? entries.slice(0, 5) : entries.filter(e =>
    (!kind || e.type === kind) && (e.category + " " + e.memo).toLowerCase().includes(query));
  return <section className="panel records">
    <div className="row-head">
      <h2>{onShowAll ? "最近の明細" : "明細一覧"}</h2>
      {onShowAll ? <button className="link" onClick={onShowAll}>すべて見る</button> : <span className="count">{rows.length}件</span>}
    </div>
    {!onShowAll && <div className="filters">
      <label className="search"><Search size={18} /><input type="search" value={keyword} placeholder="カテゴリ・メモで検索" aria-label="カテゴリ・メモで検索" onChange={e => setKeyword(e.target.value)} /></label>
      <label className="select"><select value={kind} aria-label="種別" onChange={e => setKind(e.target.value)}>
        <option value="">すべて</option><option value="expense">支出</option><option value="income">収入</option>
      </select><ChevronDown size={16}/></label>
    </div>}
    <div className="record-grid headings"><span>日付</span><span>カテゴリ</span><span>メモ</span><span>金額</span><span/></div>
    {rows.slice(0, limit).map(e => <div className="record-grid record" key={e.id}>
      <time dateTime={e.date}>{shortDate(e.date)}</time>
      <span className="record-category"><CategoryIcon entry={e}/><span>{e.category}</span></span>
      <span className="memo" title={e.memo}>{e.memo || "—"}</span>
      <b className={e.type}>{e.type === "income" ? "+" : "−"}{yen(e.amount)}</b>
      {!sample && <button className="icon-btn" onClick={() => onEdit(e)} aria-label={e.date + " " + e.category + "の明細を編集"}><Pencil size={16}/></button>}
    </div>)}
    {!rows.length && <p className="empty">{entries.length ? "条件に合う明細がありません。" : "この月の明細はありません。"}</p>}
    {rows.length > limit && <button className="secondary more" onClick={() => setLimit(limit + 30)}>さらに表示</button>}
  </section>;
}
