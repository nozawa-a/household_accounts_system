import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Wallet } from "lucide-react";
import { breakdown, monthTitle, yen, type Entry, type Totals } from "./model";

const colors = ["#406df5", "#28b9a1", "#ffa945", "#9975f5", "#ff7785", "#84b8f5"];

function TrendLine({ values }: { values: number[] }) {
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((v, i) => [i * 13, 40 - 33 * (v - min) / range]);
  const d = points.map(([x, y], i) => i
    ? "C" + (x - 7) + " " + points[i-1][1] + " " + (x - 6) + " " + y + " " + x + " " + y
    : "M0 " + y).join(" ");
  return <svg className="spark" viewBox="0 0 145 52" aria-hidden="true">
    <path d={d + " V52 H0 Z"} fill="currentColor" opacity=".08" />
    <path d={d} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>;
}

export function MonthlyCards({ months }: { months: Totals[] }) {
  return <section className="summaries" aria-label="月の集計">
    {(["balance", "income", "expense"] as const).map((key, index) => {
      const Icon = [Wallet, ArrowDownLeft, ArrowUpRight][index];
      const values = months.map(m => key === "balance" ? m.income - m.expense : m[key]);
      const value = values.at(-1)!;
      const delta = value - values.at(-2)!;
      return <article className={"panel metric " + key} key={key}>
        <h2><span><Icon size={19} strokeWidth={2.3} /></span>{["収支", "収入", "支出"][index]}</h2>
        <strong className={Math.abs(value) > 9999999 ? "large-value" : ""}>{yen(value)}</strong>
        <div className="delta">前月比 <b>{delta > 0 && "+"}{yen(delta)}</b></div>
        {index === 0
          ? <svg className="waves" aria-hidden="true" viewBox="0 0 300 160" preserveAspectRatio="none">
              <path fill="white" opacity=".085" d="M0 158C104 80 143 207 222 96Q261 31 300 20V160H0Z" />
              {Array.from({length: 14}, (_, i) => <path key={i} fill="none" stroke="white" opacity=".18"
                d={"M30 188C120 " + (48 + i * 9) + " 186 " + (242 - i * 6) + " 312 " + (18 + i * 6)} />)}
            </svg>
          : <TrendLine values={values} />}
      </article>;
    })}
  </section>;
}

function scale(value: number) {
  const unit = Math.pow(10, Math.floor(Math.log10(value || 1)) - 1);
  return [10, 12, 16, 20, 24, 32, 40, 48, 60, 80, 100]
    .map(n => n * unit).find(n => n >= value) || value;
}

export function Trends({ months }: { months: Totals[] }) {
  const [count, setCount] = useState(6);
  const visible = months.slice(-count);
  const max = Math.max(4, scale(Math.max(...visible.flatMap(r => [r.income, r.expense])) || 400000));
  const label = (n: number) => max >= 40000 ? Number((n / 10000).toFixed(2)) + (n ? "万" : "") : n.toLocaleString("ja-JP");
  return <section className="panel chart trends">
    <div className="row-head">
      <h2>収支の推移</h2>
      <label className="select"><select aria-label="表示期間" value={count} onChange={e => setCount(Number(e.target.value))}>
        <option value="6">過去6か月</option><option value="12">過去12か月</option>
      </select><ChevronDown size={15}/></label>
    </div>
    <div className="keys"><span><i className="income-bar"/>収入</span><span><i className="expense-bar"/>支出</span></div>
    <div className={"plot range-" + count}>
      {[4, 3, 2, 1, 0].map(n => <div key={n} className="gridline" style={{bottom: n * 25 + "%"}}><span>{label(max * n / 4)}</span></div>)}
      {visible.map(m => <div key={m.month} className="bar-pair" tabIndex={0}
        aria-label={monthTitle(m.month) + " 収入 " + yen(m.income) + " 支出 " + yen(m.expense)}>
        <div className="income-bar" style={{ height: 100 * m.income / max + "%" }} />
        <div className="expense-bar" style={{ height: 100 * m.expense / max + "%" }} />
        <span>{Number(m.month.slice(5))}月</span>
        <div className="plot-tip"><b>{monthTitle(m.month)}</b><br />収入　{yen(m.income)}<br />支出　{yen(m.expense)}</div>
      </div>)}
    </div>
  </section>;
}

export function Donut({ records, onDetails }: { records: Entry[]; onDetails: () => void }) {
  const grouped = breakdown(records, "expense");
  const total = grouped.reduce((sum, [, amount]) => sum + amount, 0);
  const shown = grouped.slice(0, 6);
  if (grouped.length > 6) shown[5] = ["その他の支出", grouped.slice(5).reduce((sum, [, value]) => sum + value, 0)];
  let end = 0;
  return <section className="panel chart expenses">
    <div className="row-head"><h2>支出の内訳</h2><button className="link" onClick={onDetails}>詳細を見る</button></div>
    <div className="distribution">
      <div className="donut">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {!total && <circle cx="60" cy="60" r="51" stroke="#eef1f6" />}
          {shown.map(([category, amount], i) => {
            const start = end;
            const size = 100 * amount / total;
            end += size;
            const gap = shown.length === 1 ? 0 : Math.min(.67, size * .1);
            return <circle key={i} cx="60" cy="60" r="51" pathLength="100" stroke={colors[i]}
              strokeDasharray={size - gap + " " + (100 - size + gap)} strokeDashoffset={-start}>
              <title>{category} {yen(amount)}（{Math.round(size)}%）</title>
            </circle>;
          })}
        </svg>
        <div>支出合計<b>{yen(total)}</b></div>
      </div>
      <div className="legend">
        {!total && <p>支出の記録はありません。</p>}
        {shown.map(([category, amount], i) =>
          <div key={i}><i style={{background:colors[i]}}/><span title={category}>{category}</span><b>{yen(amount)}</b></div>
        )}
      </div>
    </div>
  </section>;
}

export function Report({ records, months }: { records: Entry[]; months: Totals[] }) {
  return <>
    <div className="charts report">
      {(["expense", "income"] as const).map(type => {
        const total = months.at(-1)![type];
        return <section className="panel chart" key={type}>
          <div className="row-head"><h2>{type === "expense" ? "支出" : "収入"}の内訳</h2><b>{yen(total)}</b></div>
          {!total && <p className="empty">この月の記録はありません。</p>}
          {breakdown(records, type).map(([name, amount], i) =>
            <div key={name} className="category-row"><div>{name}<small>{Math.round(amount / total * 100)}%</small><b>{yen(amount)}</b></div>
              <div className="track"><div style={{background: colors[i % colors.length],width: amount / total * 100 + "%"}} /></div>
            </div>)}
        </section>;
      })}
    </div>
    <section className="panel chart history">
      <h2>過去12か月の収支</h2>
      <table><thead><tr><th>年月</th><th>収入</th><th>支出</th><th>収支</th></tr></thead>
        <tbody>{months.slice().reverse().map(m => <tr key={m.month}><td>{monthTitle(m.month)}</td>
          <td>{yen(m.income)}</td><td>{yen(m.expense)}</td><td>{yen(m.income - m.expense)}</td></tr>)}</tbody>
      </table>
    </section>
  </>;
}
