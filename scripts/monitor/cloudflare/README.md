# DUST LINE の独立監視

`dustline-health-monitor` は公式サイトとは別の Cloudflare Worker です。GitHub Actions の起動や認証情報に依存しません。Cron は毎時 00・15・30・45 分です。公開 URL、会員 DB、Stripe、PDF 保管先の権限は使用しません。

## 検査範囲

- 創刊号、会員ログイン、第2号の案内ページの応答を確認します。
- 配信中の JavaScript で会員 API の送信元設定を確認します。フロントエンドの分割やビルド方法を変える際には、この検査とテストを更新してください。
- 予約ドメインの架空アドレスでログイン申請の受付を確認します。実在会員のメール到着、ログイン完了、PDF 本文、決済は対象外です。
- 第2号の販売 API が公開中の状態を返すことを確認します。意図して販売を停止する場合は監視対象を見直してください。

失敗した項目だけを30秒後に再確認します。初回正常時、障害検知時、障害箇所の変更時、同一障害の継続中は6時間ごと、全項目の復旧時に編集部の Gmail へ送信します。未送信の通知は次回も条件を満たせば再試行します。Durable Object には直近の検査時刻、障害項目名、送信時刻だけを保存します。

## 検証と配置

リポジトリ直下で依存関係をインストールし、以下を実行します。

```sh
node --test scripts/monitor/cloudflare/monitor.test.mjs
npx wrangler deploy --config scripts/monitor/cloudflare/wrangler.json --dry-run
```

本番は `dust-line-site` が存在するアカウントを確認し、`npx wrangler deploy --config scripts/monitor/cloudflare/wrangler.json` で独立した監視 Worker だけを配置します。公式サイトのデプロイでは更新されません。

Workers のログで `dustline-health` の cron、時刻、5件の検査結果、通知状態を確認します。初回は受信トレイに「監視開始テスト」が届くこと、次の正常時は `quiet` になることを確認します。Cron 自体の停止や Cloudflare 全体の障害では通知できないため、独立した GitHub の WebKit 監視も残します。
