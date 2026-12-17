"use client";

import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, ChevronLeft, ChevronRight, FileSpreadsheet, LayoutDashboard,
  List, LogOut, Plus, UserRound, X } from "lucide-react";
import { monthTitle, shiftMonth, type Entry, type Ledger } from "./model";
import { exportCsv, loadMonth, request } from "./api";
import { MonthlyCards, Trends, Donut, Report } from "./Charts";
import { CsvDialog, EntryDialog } from "./Dialogs";
import Records from "./Records";
import { exampleLedger } from "./sample";

const pages = [
  { text: "ホーム", icon: LayoutDashboard },
  { text: "明細一覧", icon: List },
  { text: "レポート", icon: BarChart3 },
];

function MonthPicker({ month, onChange }: {month: string; onChange: (value: string) => void}) {
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const [open, setOpen] = useState(false);
  return <div className="month-picker" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
    <button className="icon-btn" aria-label="前の月" disabled={month === "0001-01"} onClick={() => {setOpen(false); onChange(shiftMonth(month, -1));}}><ChevronLeft size={20}/></button>
    <h1><button aria-expanded={open} onClick={() => {setYear(Number(month.slice(0, 4))); setOpen(!open);}}>{monthTitle(month)}<CalendarDays size={19}/></button></h1>
    <button className="icon-btn" aria-label="次の月" disabled={month === "9999-12"} onClick={() => {setOpen(false); onChange(shiftMonth(month, 1));}}><ChevronRight size={20}/></button>
    {open && <>
      <button aria-label="年月選択を閉じる" className="dismiss" onClick={() => setOpen(false)} />
      <section className="popover month-pop">
        <div className="row-head"><button className="icon-btn" aria-label="前年" disabled={year <= 1} onClick={() => setYear(year - 1)}><ChevronLeft size={18}/></button>
          <b>{year}年</b><button aria-label="翌年" className="icon-btn" disabled={year >= 9999} onClick={() => setYear(year + 1)}><ChevronRight size={18}/></button></div>
        <div>{Array.from({length: 12}, (_, i) => {
          const key = String(year).padStart(4, "0") + "-" + String(i + 1).padStart(2, "0");
          return <button key={key} aria-pressed={key === month} onClick={() => {setOpen(false); onChange(key);}}>{i + 1}月</button>;
        })}</div>
      </section>
    </>}
  </div>;
}

export default function Dashboard({ today, username, logout }: { today: string; username: string; logout: string }) {
  const current = today.slice(0, 7);
  const [month, setMonth] = useState(current);
  const [page, setPage] = useState(0);
  const [account, setAccount] = useState(false);
  const [modal, setModal] = useState<"csv" | "create" | Entry | null>(null);
  const [ledger, setLedger] = useState<Ledger>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [examples, setExamples] = useState(true);
  const refresh = () => setRevision(n => n + 1);
  const hideExamples = () => {
    setExamples(false);
    try { localStorage.setItem("hideExamples", "1"); } catch { /* Storage disabled. */ }
  };
  useEffect(() => {
    try { setExamples(!localStorage.getItem("hideExamples")); } catch { /* Storage disabled. */ }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    loadMonth(month, controller.signal).then(value => {
      if (!controller.signal.aborted) setLedger(value);
    }).catch(e => {
      if (!controller.signal.aborted) setError(e instanceof TypeError ? "ネットワーク接続を確認してください。" : e.message);
    });
    return () => controller.abort();
  }, [month, revision]);
  useEffect(() => {
    const onVisible = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 3200);
    return () => clearTimeout(timer);
  }, [message]);

  const entry = typeof modal === "object" && modal ? modal : undefined;
  const sample = !!ledger && !ledger.hasRecords && examples && month === current;
  const view = sample ? exampleLedger(month, today) : ledger;
  const loaded = view && view.months.at(-1)?.month === month;
  function saved(text: string, newMonth = month) {
    hideExamples();
    setMessage(text);
    setLedger(undefined);
    setMonth(newMonth);
    refresh();
  }
  function navigate(tab: number) {
    setPage(tab);
    window.scrollTo(0, 0);
  }

  return <>
    <header><div className="shell topbar">
      <button className="brand" onClick={() => {navigate(0); setMonth(current);}}><img src="/favicon.svg" alt=""/>Kakeibo</button>
      <nav aria-label="メインメニュー">{pages.map(({text, icon: Icon}, i) =>
        <button key={text} aria-current={page === i ? "page" : undefined} onClick={() => navigate(i)}><Icon size={18}/>{text}</button>)}</nav>
      <div className="tools">
        <button className="csv-btn" aria-label="CSV管理" onClick={() => setModal("csv")} disabled={!ledger || !!error}><FileSpreadsheet size={18}/><span>CSV管理</span></button>
        <button className="avatar" aria-label="アカウント" aria-expanded={account} onClick={() => setAccount(!account)}><UserRound size={20}/></button>
        {account && <>
          <button className="dismiss" aria-label="閉じる" onClick={() => setAccount(false)} />
          <div className="popover user-pop"><b>{username}</b><a target="_top" href={logout}><LogOut size={17}/>ログアウト</a></div>
        </>}
      </div>
    </div></header>

    <main className="shell">
      <div className="toolbar">
        <MonthPicker month={month} onChange={setMonth}/>
        {current !== month && <button className="link today" onClick={() => setMonth(current)}>今月</button>}
        {sample && !error && <button className="sample-tag" title="サンプルを非表示にする" onClick={hideExamples}>サンプル表示中<X size={15}/></button>}
        <button aria-label="記録を追加" className="primary add" disabled={!loaded || !!error} onClick={() => setModal("create")}><Plus size={20}/><span>記録を追加</span></button>
      </div>
      {error ? <div className="panel empty" role="alert"><p>{error}</p><button className="secondary" onClick={refresh}>再読み込み</button></div>
        : !loaded ? <div className="loading" role="status">家計簿を読み込んでいます…</div>
        : <>
          {page !== 1 && <MonthlyCards months={view.months}/>}
          {page === 0 && <div className="charts"><Trends months={view.months}/><Donut records={view.records} onDetails={() => navigate(2)}/></div>}
          {page === 2 ? <Report months={view.months} records={view.records}/> :
            <Records key={month + page} entries={view.records} sample={sample} onEdit={setModal} onShowAll={page === 0 ? () => navigate(1) : undefined}/>}
          {!ledger?.hasRecords && <div className="intro">
            {sample ? "サンプルは保存されません。最初の記録を追加すると、自分の家計簿に切り替わります。" : "お手元に家計簿のCSVがあれば、最初の記録を追加する前に取り込めます。"}
            <button className="link" onClick={() => setModal("csv")}>CSVを取り込む</button>
          </div>}
        </>}
    </main>

    {message && <div className="toast" role="status">{message}</div>}
    {modal === "csv" ? <CsvDialog hasRecords={!!ledger?.hasRecords} onClose={() => setModal(null)} onExport={exportCsv}
      onImport={async records => {
        await request("import", "POST", {records});
        saved(records.length + "件の明細を取り込みました", records.map(r => r.date).sort().at(-1)!.slice(0, 7));
      }}/> : modal && <EntryDialog entry={entry} date={month === current ? today : month + "-01"} onClose={() => setModal(null)}
        onSave={async draft => {
          await request(entry ? "records/" + entry.id : "records", entry ? "PUT" : "POST", draft);
          saved(entry ? "明細を更新しました" : "明細を登録しました", draft.date.slice(0, 7));
        }}
        onDelete={async () => {
          if (!entry) return;
          await request("records/" + entry.id, "DELETE");
          saved("明細を削除しました");
        }}/>}
  </>;
}
