import { devices, webkit } from 'playwright-core'
import { setTimeout as delay } from 'node:timers/promises'

const site = 'https://dustline.jp'
const loginAPI = site + '/api/members/request'
const catalogAPI = site + '/api/catalog/issue-02'
const address = 'dustline-webkit-monitor@example.invalid'
const mobile = devices['iPhone 13']

// Allow only public site reads and a login request for a reserved, nonexistent
// address. Never submit a registration, a verification link or a checkout.
async function restrictTraffic(route) {
  const request = route.request()
  const url = new URL(request.url())
  if (url.origin === site && ['GET', 'HEAD'].includes(request.method())) return route.continue()
  if (request.method() === 'POST' && url.href === loginAPI) {
    let body
    try { body = request.postDataJSON() } catch { return route.abort() }
    if (body?.intent === 'login' && body.email === address) return route.continue()
  }
  return route.abort()
}

async function open(page, path) {
  const response = await page.goto(site + path, { waitUntil: 'domcontentloaded' })
  if (response?.status() !== 200 || new URL(page.url()).pathname !== path) return false
  return true
}

async function login(page) {
  if (!await open(page, '/issues/issue-01/')) return '創刊号ページの応答異常'
  await page.getByRole('link', { name: '登録済みの方はログイン' }).click()
  await page.waitForURL(url => url.origin === site && url.pathname === '/account/login/' &&
    url.searchParams.get('returnTo') === '/issues/issue-01/')
  await page.getByRole('textbox', { name: 'メールアドレス' }).fill(address)
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url() === loginAPI && r.request().method() === 'POST'),
    page.getByRole('button', { name: 'メールを受け取る' }).click(),
  ])
  if (response.status() !== 202) return 'ログイン申請 HTTP ' + response.status()
  if ((await response.json()).ok !== true) return 'ログイン申請の応答異常'
  await page.getByRole('status').filter({ hasText: '10分以内' }).waitFor()
}

async function sales(page) {
  const [response, opened] = await Promise.all([
    page.waitForResponse(r => r.url() === catalogAPI),
    open(page, '/magazine/issue-02/'),
  ])
  if (!opened) return '第2号ページの応答異常'
  if (response.status() !== 200) return '販売情報 HTTP ' + response.status()
  const issue = await response.json()
  if (issue.id !== 'issue-02' || issue.on_sale !== true) return '第2号の販売準備が整っていません'
  await page.getByRole('button', { name: /円で購入手続きへ/ }).waitFor()
}

async function check(browser, name, probe) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const context = await browser.newContext({
      ...mobile, locale: 'ja-JP', serviceWorkers: 'block',
      userAgent: mobile.userAgent + ' DUSTLINE-HealthCheck/1.0',
    })
    let failure
    try {
      await context.route('**/*', restrictTraffic)
      const page = await context.newPage()
      page.setDefaultTimeout(15000)
      failure = await probe(page)
    } catch {
      // Do not print request bodies, cookies, URLs with parameters or page text.
      failure = '画面・通信の確認に失敗しました'
    } finally {
      await context.close()
    }
    if (!failure) {
      console.log(name + ' 正常（' + attempt + '回目）')
      return
    }
    if (attempt === 2) {
      console.error('::error title=' + name + 'を確認してください::' + failure + '（再試行でも失敗）')
      process.exitCode = 1
      return
    }
    console.log(name + ' ' + failure + '。30秒後に再確認します')
    await delay(30000)
  }
}

const browser = await webkit.launch()
try {
  await Promise.all([
    check(browser, '創刊号・会員ログイン', login),
    check(browser, '第2号の販売', sales),
  ])
} finally {
  await browser.close()
}
