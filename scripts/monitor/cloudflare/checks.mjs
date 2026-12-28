const origin = 'https://dustline.jp'
const loginAddress = 'dustline-cf-monitor@example.invalid'
export const expect = (ok, detail) => { if (!ok) throw new CheckError(detail) }
class CheckError extends Error {}

// Only fixed public routes, the referenced bundle and explicit checks from the
// scheduled handler. Do not follow redirects or retain cookies.
export async function probe(request = fetch, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), extra = []) {
  async function read(path, type, post = false) {
    const headers = { Accept: type, 'User-Agent': 'DUSTLINE-HealthCheck/1.0 (Cloudflare)' }
    if (post) {
      headers.Origin = origin
      headers['Content-Type'] = 'application/json'
    }
    const response = await request(origin + path, {
      method: post ? 'POST' : 'GET', headers, redirect: 'manual',
      signal: AbortSignal.timeout(12000), cache: 'no-store',
      ...(post ? { body: JSON.stringify({ intent: 'login', email: loginAddress }) } : {}),
    })
    if (response.status !== (post ? 202 : 200)) {
      await response.body?.cancel()
      throw new CheckError('HTTP ' + response.status)
    }
    expect(response.headers.get('content-type')?.includes(type), '応答形式が不正です')
    return type === 'application/json' ? response.json() : response.text()
  }

  async function page(path, title) {
    const html = await read(path, 'text/html')
    expect(/<title>[^<]*DUST LINE[^<]*<\/title>/i.test(html) && html.includes(title) &&
      html.includes('id="root"'), 'ページを確認できません')
    return html
  }

  const targets = [
    ['創刊号', () => page('/issues/issue-01/', '創刊号')],
    ['会員ログイン画面', async () => {
      const html = await page('/account/login/', 'ログイン')
      const script = html.match(/<script\b[^>]*\bsrc="(\/assets\/index-[\w-]+\.js)"/i)?.[1]
      expect(script, 'アプリの読み込み先がありません')
      const source = await read(script, 'javascript')
      // PR 73: the same-origin login POST must keep its origin in WebKit.
      const apiRequest = /fetch\(\s*['"\x60]\/api\/['"\x60][^;]{0,360}referrerPolicy\s*:\s*['"\x60]origin['"\x60]/
      expect(source.includes('members/request') && apiRequest.test(source),
        'ログイン処理の送信元設定を確認してください')
    }],
    ['ログイン申請', async () => {
      const body = await read('/api/members/request', 'application/json', true)
      expect(body?.ok === true, '申請を受け付けていません')
    }],
    ['第2号の誌面案内', () => page('/magazine/issue-02/', '第2号')],
    ['第2号の販売', async () => {
      const issue = await read('/api/catalog/issue-02', 'application/json')
      expect(issue?.id === 'issue-02' && issue.on_sale === true, '販売可能な状態ではありません')
      expect(issue.price_jpy === 1480 && issue.currency === 'JPY', '販売価格または通貨が一致しません')
    }],
    ...extra,
  ]

  const attempt = async entries => Promise.all(entries.map(async ([name, check]) => {
    try { await check(); return null }
    catch (error) {
      return { name, detail: error instanceof CheckError ? error.message : '通信または応答の異常' }
    }
  }))
  const initial = await attempt(targets)
  const retry = targets.filter((_, index) => initial[index])
  if (retry.length) await sleep(30000)
  return { checked: targets.length, retried: retry.length, errors: (await attempt(retry)).filter(Boolean) }
}
