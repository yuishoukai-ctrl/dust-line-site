# 公式サイトの更新

本番の会員ログイン、電子版の閲覧、購入記録と部品の仮予約は Cloudflare Workers・D1・非公開R2を使います。決済は引き続きStripeです。

ログインと無料会員登録では、申請した画面にメールの6桁コードを入力するか、同じブラウザでメールのリンクを開きます。どちらも10分間有効で、片方を使うと両方が失効します。コードを5回間違えた場合はリンクを使うか、前回の申請から60秒後に再送します。再送後は最新のメールを使ってください。

登録前・登録未完了の方にはログインメールが届きません。無料会員登録から手続きしてください。登録済みの方には登録メールを再送しません。購入履歴を引き継ぐには、プラス記号以降も含めて登録時と同じアドレスでログインしてください。

## 確認手順

リポジトリのルートで Node.js 22 と `npm ci` を使用します。通常のテストは `npm test`、会員認証のテストは `node --test next-cloudflare/members/members.test.mjs` です。どちらも読者への送信や実決済を行いません。

スマートフォン相当の表示と認証後の遷移は、`scripts/monitor` の依存パッケージとWebKitを用意し、ルートから `node next-cloudflare/cutover/build.mjs`、`node scripts/monitor/member-code-browser.mjs` の順に実行して確認します。メール・会員API・PDFはローカルのテストデータを使います。

本番と同じ公開用のTurnstileサイトキーを `VITE_PARTS_RESERVATION_TURNSTILE_SITE_KEY` に設定し、必要に応じて `VITE_GA4_MEASUREMENT_ID` を指定します。`DUSTLINE_TEST_OUTPUT` は `qa/release-13` に指定します。以下の手順はローカルで完結します。

```sh
node next-cloudflare/cutover/build.mjs --release
node scripts/prerender.mjs --cutover-release
node next-cloudflare/release/check-local.mjs
node next-cloudflare/release/check-ongoing.mjs
node node_modules/wrangler/bin/wrangler.js deploy --config qa/release-13/wrangler.offline.json --dry-run --outdir qa/release-13/bundle
```

## 配信の再開

1. レビューを経て変更をmainに反映する間は、旧Cloudflare配信を停止し、`DUSTLINE_MEMBER_BACKEND` を未設定にします。`SITE_HOSTING` は `cloudflare` を維持します。
2. mainに新しいワークフローが存在することを確認後に有効化し、手動実行で `publish` のチェックを外します。現在のWorker、配信比率、D1、R2、価格、必須シークレットの登録とビルド結果を照合します。この実行では配信しません。
3. 照合に成功してから `DUSTLINE_MEMBER_BACKEND` を `cloudflare-d1` にします。以後のmainへの反映は照合に成功すると自動配信されます。手動配信には `publish` の選択も必要です。

照合が失敗した場合は配信を停止し、対象の設定と直近の変更を確認します。元の配信処理やルートの設定ファイルで直接デプロイすると旧データベースに接続する恐れがあります。移行元への復旧には切替後の会員・注文・予約の差分と決済通知の照合が必要です。バックアップや本人情報、認証情報、非公開の誌面をリポジトリに追加しないでください。
