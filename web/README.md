# Kakeibo Web

本人専用の家計簿画面です。開発には Node.js 22.13 以上、npm、Python 3.13 を使用します。

## ローカル起動

[初回セットアップ](../README.md#初回セットアップ) を済ませたら、どのディレクトリからでも以下のコマンドで起動できます。リポジトリの保存先が異なる場合は `$HOME/studying/household_accounts_system` を置き換えてください。

**ターミナル1でFastAPIを起動します。** ローカル開発時は `HOUSEHOLD_API_TOKEN` を設定しないでください。

```bash
(
  cd "$HOME/studying/household_accounts_system" &&
  .venv/bin/python -m uvicorn backend.app:app --host 127.0.0.1 --port 8100 --no-proxy-headers
)
```

**ターミナル1を開いたまま、ターミナル2でWeb画面を起動します。**

```bash
(
  cd "$HOME/studying/household_accounts_system/web" &&
  npm run dev -- --hostname 127.0.0.1 --port 5173
)
```

[家計簿](http://127.0.0.1:5173/) と [FastAPIの対話式ドキュメント](http://127.0.0.1:8100/docs) が開けます。開発時は Sites のテスト用ログインとローカル専用DBを使います。認証画面で止まった場合は [開発用ログイン](http://127.0.0.1:5173/signin-with-chatgpt?return_to=/) を開きます。

停止するには、両方のターミナルでそれぞれ `Ctrl+C` を押します。

## ファイル構成

| 場所 | 担当 |
| --- | --- |
| `app/ledger/Dashboard.tsx` | 画面切り替え、年月の選択、保存後の再読み込み |
| `app/ledger/Charts.tsx` | 月別の推移、カテゴリの内訳、レポート |
| `app/ledger/Records.tsx` | 明細の一覧と検索 |
| `app/ledger/Dialogs.tsx` | 入力、削除確認、CSVの取り込みと書き出し |
| `app/ledger/api.ts` | ブラウザからの通信 |
| `app/api/[...path]/route.ts` | Sitesのログイン確認とFastAPIへの中継 |
| `lib/csv.ts` | 明細のCSV読み書きと入力検証 |

## 動作確認

```bash
(
  cd "$HOME/studying/household_accounts_system/web" &&
  npm test &&
  npx tsc --noEmit &&
  npm run build
)
```

## 非公開サイト

Sites の公開範囲は所有者のみにします。サーバー環境変数に `HOUSEHOLD_API_URL`（HTTPSのオリジン）と `HOUSEHOLD_API_TOKEN` を設定します。両方ともブラウザには渡しません。Sites サーバーはログイン中の利用者IDを使い、許可されたAPIのパスだけを中継します。

Railway は `/backend` をルートに指定して Dockerfile をビルドします。永続ボリュームを `/data` にマウントし、`HOUSEHOLD_API_TOKEN` に Sites と同じ専用トークンを設定します。トークンがないとコンテナは起動しません。環境変数と秘密情報はリポジトリへ保存しないでください。
