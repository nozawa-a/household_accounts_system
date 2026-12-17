# Kakeibo｜家計簿アプリ

収入・支出を記録して、毎月の収支やカテゴリごとの支出を確認できる家計簿です。ブラウザで使うWeb版と、Pythonだけで動くコマンドライン版（CLI版）があります。

| | Web版 | CLI版 |
| --- | --- | --- |
| 主な用途 | スマホやPCから同じ家計簿を確認する | ターミナルで手元のCSVを管理する |
| 機能 | 明細の登録・編集・削除、検索、グラフ、月別レポート | 明細の登録・編集・削除、一覧、月別・カテゴリ別集計 |
| 使用技術 | React、TypeScript、Python、FastAPI、SQLite | Python標準ライブラリ |
| 保存先 | ローカルまたはクラウドのSQLite | 実行ディレクトリの `records.csv` |

**CLI版から移行する場合は、Web版に最初の明細を登録する前に[CSVを取り込んでください](#csvの取り込みと書き出し)。** Web版とCLI版のデータは自動同期されません。

## Web版

### ローカルで起動する

Python 3.13、Node.js 22.13以上、npmを使用します。以下はmacOS・Linux向けの手順です。ターミナルを2つ開き、それぞれリポジトリのルートから実行します。

**1. FastAPIを起動する**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python -m uvicorn backend.app:app --host 127.0.0.1 --port 8100 --no-proxy-headers
```

ローカル開発時は `HOUSEHOLD_API_TOKEN` を設定せずに起動します。初回起動時に `backend/data/household.db` が作成されます。

**2. Web画面を起動する**

```bash
cd web
npm ci
npm run dev -- --hostname 127.0.0.1 --port 5173
```

ブラウザで [家計簿を開く](http://127.0.0.1:5173/)。ローカルでは開発用のアカウントと専用のDBを使用します。APIの入出力は [FastAPIのドキュメント](http://127.0.0.1:8100/docs) で確認できます。

### 画面の使い方

| 画面・操作 | できること |
| --- | --- |
| ホーム | 年月を選び、収入・支出・収支、前月との差、直近6か月または12か月の推移、支出の内訳を確認 |
| 記録を追加 | 収入または支出を選び、日付・金額・カテゴリ・任意のメモを登録 |
| 明細一覧 | 選択月の明細をカテゴリやメモで検索し、収入・支出で絞り込み。鉛筆アイコンから編集・削除 |
| レポート | 収入と支出のカテゴリ別金額・構成比、直近12か月の収支を確認 |

明細がない場合、当月にサンプルが表示されます。サンプルはDBに保存されません。「サンプル表示中」の×で閉じるか、明細を登録すると自分の家計簿に切り替わります。

### CSVの取り込みと書き出し

1. CLI版で「8. 保存して終了」を選び、最新の `records.csv` を保存します。
2. 移行先のWeb版で「CSV管理」を開き、UTF-8のCSVファイルを選択します。
3. 収入と支出の件数を確認し、「取り込む」を押します。

取り込みは**全期間の明細が0件のときに限り、最大500件まで**可能です。入力に誤りがある場合は、一部の行だけを保存することはありません。

登録後は「CSV管理」から全期間の明細を書き出せます。501件以上のCSVは、現在の取り込み機能ではそのまま復元できません。

```csv
date,type,category,amount,memo,created_at
2026-05-01,income,給与,200000,5月分,2026-05-01 09:00:00
2026-05-04,expense,食費,1200,昼食,2026-05-04 12:30:00
```

| 列 | Web版の入力条件 |
| --- | --- |
| `date` | 取引日。実在する日付を `YYYY-MM-DD` で指定 |
| `type` | `income`（収入）または `expense`（支出） |
| `category` | 50文字以内。CSVの空欄は「未分類」として取り込み |
| `amount` | 1〜999,999,999円の整数。桁区切りや通貨記号は不要 |
| `memo` | 2,000文字以内。空欄・複数行に対応 |
| `created_at` | 登録日時。形式は `YYYY-MM-DD HH:MM:SS`。空欄や、この列がない旧形式にも対応 |

## CLI版

リポジトリのルートで次のコマンドを実行します。外部パッケージは不要です。

```bash
python3 main.py
```

| 番号 | 操作 | 入力方法 |
| --- | --- | --- |
| 1 / 2 | 収入 / 支出を登録 | 日付、カテゴリ、1円以上の整数、メモの順に入力 |
| 3 | 一覧を表示 | 明細の番号、内容、登録日時を確認 |
| 4 / 5 | 月ごとの合計 / カテゴリ別の合計を表示 | `2026-05` のように年月を入力 |
| 6 | 登録データを編集 | 番号を指定し、変更しない項目は空欄のままEnter |
| 7 | 登録データを削除 | 一覧に表示された明細の番号を入力 |
| 8 | 保存して終了 | 日付順に並べて `records.csv` に保存。ファイルがなければ作成 |

日付は `YYYY-MM-DD` 形式で入力します。メモは複数行入力でき、空行で確定すると保存内容が表示されます。入力中に `0` を指定するとメニューに戻ります。メモの2行目以降では `0` も本文として扱います。

上のCSV例を使い、メニューの `4` で `2026-05` を指定したときの結果です。

```text
--- 2026-05 の集計 ---
収入合計: 200,000円
支出合計: 1,200円
収支: 198,800円
```

## システム構成

```mermaid
flowchart LR
    browser["ブラウザ"] --> site["ChatGPT Sites<br/>React・TypeScript"]
    site -->|"ログインを確認して中継"| api["Railway<br/>Python・FastAPI"]
    api --> db[("SQLite")]
    cli["CLI・Python"] --> csv["records.csv"]
    csv -->|"手動で取り込み"| browser
    browser -->|"書き出し"| csv
```

クラウド版はサイトの所有者だけが利用できる構成です。Sitesのサーバーがログインを確認し、専用トークンと利用者IDを付けてFastAPIに接続します。Railwayでは永続ボリュームの `/data/household.db` に保存します。[クラウドの設定手順](web/README.md#非公開サイト)も参照してください。

### 主なファイル

| ファイル | 役割 |
| --- | --- |
| [main.py](main.py) | CLIのメニュー、入力処理、CSVの読み書き |
| [web/app/ledger/](web/app/ledger/) | ダッシュボード、グラフ、明細一覧、入力フォーム |
| [web/lib/csv.ts](web/lib/csv.ts) | CSVの変換、ヘッダーと列数の検証 |
| [web/app/api/](web/app/api/) | ログイン確認とFastAPIへのリクエスト中継 |
| [backend/app.py](backend/app.py) | FastAPIの起動、DB初期化、エラー処理 |
| [backend/access.py](backend/access.py)・[models.py](backend/models.py) | アクセス制御、入力値の検証 |
| [backend/records.py](backend/records.py)・[summary.py](backend/summary.py) | 明細の登録・取得・更新・削除、一括取り込み、月別集計 |
| [backend/schema.sql](backend/schema.sql)・[database.py](backend/database.py) | テーブル、インデックス、SQLite接続 |

### APIとデータベース

| メソッド | パス | 処理 |
| --- | --- | --- |
| GET | `/api/records?month=2026-05` | 指定月の明細を取得。年月を省略すると全期間 |
| POST | `/api/records` | 明細を1件登録 |
| PUT | `/api/records/{id}` | 指定した明細を更新 |
| DELETE | `/api/records/{id}` | 指定した明細を削除 |
| GET | `/api/summary?month=2026-05` | 指定月までの12か月の収入・支出を取得 |
| POST | `/api/import` | Web画面でCSVから変換したJSONを一括登録 |

登録と更新では次の形式のJSONを送信します。一括登録では、明細の配列を `{"records": [...]}` の形で送信します。

```json
{
  "date": "2026-05-04",
  "type": "expense",
  "category": "食費",
  "amount": 1200,
  "memo": "昼食"
}
```

SQLiteの `records` テーブルでは `id` を主キーとし、`owner_id`、`date`、`id` の複合インデックスを使って利用者ごとに明細を取得します。月次集計の基準は取引日です。新規登録時には日本時間で登録日時を記録し、編集時にも元の登録日時を保持します。

## テスト

Web版のセットアップ後、リポジトリのルートから実行します。Pythonのテストには一時ディレクトリのCSVとDBを使用します。

```bash
.venv/bin/python -m pip install httpx
.venv/bin/python -m unittest discover -s tests -v
```

CLI版だけを利用する場合は `python3 -m unittest discover -s tests` で実行できます。FastAPIやテスト用HTTPクライアントがない環境ではAPIテストがスキップされます。

Web版のCSV変換・集計処理のテストと型チェックは以下の手順で実行します。

```bash
cd web
npm test
npx tsc --noEmit
```
