import { expect } from './checks.mjs'

const workers = [['dust-line-site', '公式サイト'], ['dustline-health-monitor', '監視Worker']]
const domains = ['dustline.jp', 'www.dustline.jp']

// Inspect the control plane. No visits to alternate hostnames or preview deployments.
export function publicationChecks({ PUBLICATION_ACCOUNT, PUBLICATION_READ_TOKEN }, request) {
  async function read(path) {
    expect(/^[0-9a-f]{32}$/.test(PUBLICATION_ACCOUNT) && PUBLICATION_READ_TOKEN,
      '公開設定の監視用認証情報がありません')
    const response = await request('https://api.cloudflare.com/client/v4/accounts/' + PUBLICATION_ACCOUNT + '/workers/' + path, {
      method: 'GET', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000),
      headers: { Authorization: 'Bearer ' + PUBLICATION_READ_TOKEN, Accept: 'application/json' },
    })
    // Never put response bodies, URLs, raw errors or credentials into an alert.
    if (response.status !== 200) {
      await response.body?.cancel()
      expect(false, '公開設定を取得できません（HTTP ' + response.status + '）')
    }
    const data = await response.json()
    expect(data?.success === true && data.result != null, 'Cloudflareの応答が不正です')
    const info = data.result_info
    if (Array.isArray(data.result)) {
      expect(!(info?.total_pages > 1) && !(info?.total_count > data.result.length),
        '公開設定の件数が増えました。全件を確認してください')
    }
    return data.result
  }

  const checks = []
  for (const [name, label] of workers) {
    checks.push([label + 'の標準URL', async () => {
      const state = await read('scripts/' + name + '/subdomain')
      expect(typeof state.enabled === 'boolean' && typeof state.previews_enabled === 'boolean',
        '標準URLとバージョン別URLの設定を確認できません')
      expect(!state.enabled, 'workers.dev が有効です')
      expect(!state.previews_enabled, 'バージョン別URLが有効です')
    }])
    checks.push([label + 'のプレビュー環境', async () => {
      const list = await read('workers/' + name + '/previews')
      expect(Array.isArray(list), 'プレビュー環境の一覧を確認できません')
      expect(list.length === 0, 'ブランチ別のプレビュー環境があります')
    }])
  }
  checks.push(['Workerの独自ドメイン', async () => {
    const list = await read('domains')
    expect(Array.isArray(list), '独自ドメインの一覧を確認できません')
    const owned = list.filter(item => workers.some(([name]) => item?.service === name))
    expect(owned.length === domains.length && domains.every(hostname => owned.some(item =>
      item.hostname === hostname && item.service === 'dust-line-site' && item.environment === 'production' &&
      item.enabled === true && item.previews_enabled === false)),
    '独自ドメインの割当またはプレビュー設定が想定と異なります')
  }])
  return checks
}
