"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Download, FileSpreadsheet, Pencil, Trash2, Upload, X } from "lucide-react";
import { parseCsv, type ImportRow } from "../../lib/csv";
import { categories, incomes, yen, type Draft, type Entry } from "./model";
import "./dialogs.css";

type Close = { onClose: () => void };
type Action = () => Promise<void>;

function useAction(onClose: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: Action, closeAfter = true) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      if (closeAfter) onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "処理に失敗しました。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

function Modal({ title, busy, onClose, children }: Close & {
  title: string;
  busy: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("[data-focus]")?.focus();
  }, [title]);

  return (
    <dialog className="ledger-modal" ref={ref} aria-labelledby="ledger-modal-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <div className="lm-heading">
        <h2 id="ledger-modal-title">{title}</h2>
        <button type="button" className="icon-btn" aria-label="閉じる" onClick={onClose} disabled={busy}>
          <X size={21} />
        </button>
      </div>
      <fieldset disabled={busy} aria-busy={busy}>{children}</fieldset>
    </dialog>
  );
}

type EntryProps = Close & {
  entry?: Entry;
  date: string;
  onSave: (draft: Draft) => Promise<void>;
  onDelete: Action;
};

export function EntryDialog({ entry, date, onSave, onDelete, onClose }: EntryProps) {
  const { busy, error, setError, run } = useAction(onClose);
  const [deleting, setDeleting] = useState(false);
  const [type, setType] = useState<Draft["type"]>(entry?.type ?? "expense");
  const options: readonly string[] = type === "expense" ? categories : incomes;
  const [selected, setSelected] = useState(
    entry ? (options.includes(entry.category) ? entry.category : "") : options[0],
  );
  const [custom, setCustom] = useState(selected ? "" : entry?.category ?? "");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [day, setDay] = useState(entry?.date ?? date);
  const [memo, setMemo] = useState(entry?.memo ?? "");

  function submit(event: FormEvent) {
    event.preventDefault();
    const category = selected || custom.trim();
    const value = amount.trim().normalize("NFKC");
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 999999999) {
      return setError("金額は1円から999,999,999円までの整数で入力してください。");
    }
    if (!category || category.length > 50) return setError("カテゴリは1〜50文字で入力してください。");
    if (memo.length > 2000) return setError("メモは2,000文字以内で入力してください。");
    run(() => onSave({ type, category, date: day, amount: Number(value), memo }));
  }

  const alert = error && <p className="lm-error" role="alert">{error}</p>;
  if (deleting && entry) {
    const back = () => { setDeleting(false); setError(""); };
    return (
      <Modal title="明細を削除しますか？" busy={busy} onClose={back}>
        <div className="lm-summary">
          <span>{entry.date}　{entry.type === "income" ? "収入" : "支出"}</span>
          <strong>{entry.category}　{yen(entry.amount)}</strong>
        </div>
        <p>削除した明細は元に戻せません。</p>
        {alert}
        <div className="lm-actions">
          <button className="secondary" data-focus onClick={back}>キャンセル</button>
          <button className="primary lm-confirm" onClick={() => run(onDelete)}>
            {busy ? "削除中…" : "削除する"}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={entry ? "明細を編集" : "明細を追加"} busy={busy} onClose={onClose}>
      <form className="lm-form" onSubmit={submit}>
        <div className="lm-type" role="radiogroup" aria-label="種別">
          {(["expense", "income"] as const).map((key) => (
            <label key={key}>
              <input type="radio" name="type" value={key} checked={type === key}
                onChange={() => {
                  setType(key);
                  setSelected((key === "expense" ? categories : incomes)[0]);
                }} />
              <span>{key === "expense" ? "支出" : "収入"}</span>
            </label>
          ))}
        </div>
        <div className="lm-pair">
          <label>金額
            <span className="lm-money">
              <input data-focus inputMode="numeric" placeholder="0" required value={amount}
                onChange={(e) => setAmount(e.target.value)} />
              <span aria-hidden="true">円</span>
            </span>
          </label>
          <label>日付
            <input type="date" value={day} required min="0001-01-01" max="9999-12-31"
              onChange={(e) => setDay(e.target.value)} />
          </label>
        </div>
        <fieldset>
          <legend>カテゴリ</legend>
          <div className="lm-options">
            {[...options, ""].map((name) => (
              <label key={name}>
                <input type="radio" name="category" checked={selected === name} value={name}
                  onChange={() => setSelected(name)} />
                <span>{name || <><Pencil size={14} />入力</>}</span>
              </label>
            ))}
          </div>
          {!selected && (
            <input aria-label="カテゴリ名" placeholder="カテゴリ名を入力" autoFocus required
              maxLength={50} value={custom} onChange={(e) => setCustom(e.target.value)} />
          )}
        </fieldset>
        <label>メモ <small>任意</small>
          <textarea rows={2} maxLength={2000} placeholder="お店の名前や買ったものなど"
            value={memo} onChange={(e) => setMemo(e.target.value)} />
        </label>
        {entry?.created_at && <small>登録日時　{entry.created_at}</small>}
        {alert}
        <div className="lm-actions">
          {entry && <button type="button" className="lm-delete"
            onClick={() => { setDeleting(true); setError(""); }}>
            <Trash2 size={17} />削除
          </button>}
          <button type="button" className="secondary" onClick={onClose}>キャンセル</button>
          <button type="submit" className="primary">{busy ? "保存中…" : entry ? "保存する" : "追加する"}</button>
        </div>
      </form>
    </Modal>
  );
}

type CsvProps = Close & {
  hasRecords: boolean;
  onImport: (rows: ImportRow[]) => Promise<void>;
  onExport: Action;
};

export function CsvDialog({ hasRecords, onClose, onImport, onExport }: CsvProps) {
  const { busy, error, run } = useAction(onClose);
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ name: string; rows: ImportRow[] } | null>(null);
  const count = preview?.rows.filter((row) => row.type === "income").length ?? 0;

  function read(file: File) {
    setPreview(null);
    run(async () => {
      const bytes = await file.arrayBuffer();
      let text: string;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        throw new Error("文字コードをUTF-8にして保存したCSVを選んでください。");
      }
      setPreview({ name: file.name, rows: parseCsv(text) });
    }, false);
  }

  return (
    <Modal title={hasRecords ? "CSVを書き出す" : "CSVを取り込む"} busy={busy} onClose={onClose}>
      {hasRecords ? (
        <p>すべての期間の明細をCSVファイルに保存します。CSVの取り込みは明細がないときだけ利用できます。</p>
      ) : (
        <>
          <p>家計簿のCSVを選択してください。件数を確認して取り込むと、クラウドの家計簿に保存されます。</p>
          <input type="file" hidden ref={fileInput} accept=".csv,text/csv" onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) read(file);
          }} />
          <button type="button" className="lm-file" data-focus onClick={() => fileInput.current?.click()}>
            <FileSpreadsheet size={29} />
            {preview ? preview.name : "CSVファイルを選択"}
            <small>{preview ? "別のファイルを選択" : "UTF-8形式・500件まで"}</small>
          </button>
          {preview && <div className="lm-summary" role="status">
            <strong>{preview.rows.length}件の明細</strong>
            <span>収入 {count}件　支出 {preview.rows.length - count}件</span>
          </div>}
        </>
      )}
      {error && <p className="lm-error" role="alert">{error}</p>}
      <div className="lm-actions">
        <button className="secondary" onClick={onClose}>キャンセル</button>
        {hasRecords ? (
          <button className="primary" data-focus onClick={() => run(onExport)}>
            <Download size={17} />{busy ? "書き出し中…" : "書き出す"}
          </button>
        ) : (
          <button className="primary" disabled={!preview} onClick={() => preview && run(() => onImport(preview.rows))}>
            <Upload size={17} />{busy ? "処理中…" : preview ? `${preview.rows.length}件を取り込む` : "取り込む"}
          </button>
        )}
      </div>
    </Modal>
  );
}
