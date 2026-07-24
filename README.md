# 経費管理アプリ（LEAGUE / Sumai+）

Google スプレッドシートをデータ保存先とした、GitHub Pages で公開する経費管理アプリ。

## 構成

- `index.html` / `css/style.css` / `js/app.js` — フロントエンド（GitHub Pages で公開）
- `gas/Code.gs` — バックエンド（Google Apps Script、Google スプレッドシートに保存）
- `js/config.js` — GAS の接続先URLとアクセストークンを設定するファイル

## セットアップ手順

### 1. Google スプレッドシート + Apps Script の準備

1. Google スプレッドシートを新規作成する
2. 「拡張機能」→「Apps Script」を開く
3. `gas/Code.gs` の内容を全てコピーしてエディタに貼り付け、保存
4. 左メニューの歯車アイコン（プロジェクトの設定）→「スクリプト プロパティ」で
   - プロパティ名: `ACCESS_TOKEN`
   - 値: 好きな英数字（自分だけが知る合言葉、例: `league2026exp`）
   を追加
5. 右上「デプロイ」→「新しいデプロイ」
   - 種類: 「ウェブアプリ」
   - 実行するユーザー: 自分
   - アクセスできるユーザー: 全員
   - デプロイ後に表示される `.../exec` で終わるURLをコピー
6. レシート画像アップロード機能はGoogleドライブへの書き込み権限が必要。
   関数選択で `getReceiptFolder` を選び「実行」→「権限を確認」→Googleアカウントで
   「許可」をクリックして権限を承認する（初回のみ。承認後、手順5のデプロイをやり直す）

### 2. フロントエンドの設定

`js/config.js` を開き、以下を書き換える:

```javascript
const CONFIG = {
  GAS_URL: 'コピーした .../exec URL',
  ACCESS_TOKEN: '手順1-4で設定した値と同じもの'
};
```

### 3. GitHub Pages で公開

```bash
git init
git add -A
git commit -m "経費管理アプリ初期構築"
git remote add origin https://github.com/<ユーザー名>/<リポジトリ名>.git
git push -u origin main
```

GitHub リポジトリの Settings → Pages で公開ブランチを設定すると、
`https://<ユーザー名>.github.io/<リポジトリ名>/` でアクセスできるようになる。

## 注意事項

- `js/config.js` にはアクセストークンが平文で入るため、**リポジトリを Public にする場合は
  トークンの推測されにくさに注意**（第三者が知っても書き込み経費がスプレッドシートに
  混入する程度で、閲覧だけなら被害は限定的。厳格に守りたい場合は Private リポジトリ推奨）
- カテゴリを追加・変更したい場合は `js/app.js` の `CATEGORIES` と `CATEGORY_COLORS` を編集する
- データの実体は Google スプレッドシートの `expenses` シート。Excelのように直接開いて確認・修正も可能
- レシート画像はGoogleドライブの「経費レシート」フォルダに自動保存され、一覧の🧾リンクから確認できる
  （画像はアップロード時にブラウザ側で自動的に縮小・圧縮される）
