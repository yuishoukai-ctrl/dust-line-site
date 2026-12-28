import { expect } from './checks.mjs'
import { hasIssueAccess } from '../../../next-cloudflare/commerce/orders.mjs'

const origin = 'https://dustline.jp'
const agent = 'DUSTLINE-HealthCheck/2.0 (Cloudflare)'
const decoder = new TextDecoder()
export const editions = [
  { slug: 'issue-01', title: '創刊号', key: 'issue-01/v23.pdf', size: 46496619, etag: 'a099746352844ab3832a2c761b792416',
    sha256: '5b157076241d94280fcce1eca52ec330c9818300f950551dd769daf67032ff05' },
  { slug: 'issue-02', title: '第2号', key: 'issue-02/v49.pdf', size: 34327130, etag: '13b550439e35cf2e3651863a5d0e844b',
    sha256: '4f2d6201754bfdab5d675a8590a309af8b84bd6c625fce2b5ab5079df377e589' },
]

// Read at most 3168 bytes per edition. Reject missing, truncated, substituted or
// malformed files. No browser session and no PDF content in diagnostics.
export async function verifyPDF(bucket, edition) {
  const { key, size, etag } = edition
  async function range(offset, length) {
    const obj = await bucket.get(key, { range: { offset, length } })
    if (!obj?.body || obj.size !== size || obj.etag !== etag || obj.range?.offset !== offset ||
        obj.range?.length !== length) {
      await obj?.body?.cancel()
      expect(false, '配信版、サイズ、または読み取り範囲が一致しません')
    }
    const bytes = await obj.arrayBuffer()
    expect(bytes.byteLength === length, 'PDFの読み取りが途中で終了しました')
    return decoder.decode(bytes)
  }
  const head = await range(0, 96)
  expect(/^%PDF-\d\.\d/.test(head), 'PDFヘッダーがありません')
  const tail = await range(size - 2048, 2048)
  const xref = Number(tail.match(/startxref\s+(\d+)\s+%%EOF\s*$/)?.[1])
  expect(Number.isSafeInteger(xref) && xref > 0 && xref < size - 16, 'PDF末尾の参照位置が不正です')
  const index = await range(xref, Math.min(1024, size - xref))
  expect(/^xref\s+\d+\s+\d+/.test(index) ||
    (/^\d+\s+\d+\s+obj\b/.test(index) && /\/Type\s*\/XRef\b/.test(index)), 'PDFの相互参照表が読めません')
}

// Once per Japanese calendar day, also verify both complete source documents
// against the release checksums without buffering or persisting the contents.
export async function verifyFullPDF(bucket, edition, createDigest = () => new crypto.DigestStream('SHA-256')) {
  const file = await bucket.get(edition.key)
  if (!file?.body || file.etag !== edition.etag || file.size !== edition.size) {
    await file?.body?.cancel()
    expect(false, 'PDF全体の取得に失敗しました')
  }
  const stream = createDigest()
  const [bytes] = await Promise.all([stream.digest, file.body.pipeTo(stream)])
  const hash = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('')
  expect(hash === edition.sha256, 'PDF全体が配信元の確定版と一致しません')
}

async function requireLogin(request, path, checkout = false) {
  // No cookie, authorization, order id or checkout instruction. Even if the
  // site regresses, an empty object cannot be interpreted as a purchase.
  const r = await request(origin + path, {
    redirect: 'manual', signal: AbortSignal.timeout(12000), cache: 'no-store',
    headers: { Origin: origin, 'User-Agent': agent, ...(checkout && {'Content-Type':'application/json'}) },
    ...(checkout ? {method:'POST',body:'{}'} : {method:'GET'}),
  })
  if (r.status !== 401) {
    await r.body?.cancel()
    expect(false, '未ログイン時の応答異常 HTTP ' + r.status)
  }
  const json = await r.json()
  if (checkout) expect(json?.error === 'AUTH_REQUIRED', '購入手続きの認証応答が不正です')
  else expect(json?.ok === false && r.headers.get('cache-control')?.includes('no-store'),
    '会員限定ページの応答が不正です')
}

async function verifyStripe(request) {
  const r = await request('https://status.stripe.com/current', {
    headers: {Accept:'application/json','User-Agent':agent}, redirect:'manual',
    cache:'no-store', signal:AbortSignal.timeout(12000),
  })
  expect(r.status === 200, 'Stripeの稼働状況を取得できません')
  const { statuses } = await r.json()
  const failed = ['api','checkout','webhooks'].filter(key => statuses?.[key] !== 'up')
  expect(!failed.length, '公式ステータス要確認 ' + failed.join('・'))
}

// The only DB operations are SELECTs. Legacy orders predate linked event IDs.
// No customer data is sent to Stripe, written to logs or stored by the monitor.
export async function verifyPayments(db, now) {
  const row = await db.prepare(
    'SELECT EXISTS(SELECT 1 FROM cutover_state WHERE id=1 AND mode=\'live\' AND phase=\'active\') AS live, ' +
    'EXISTS(SELECT 1 FROM commerce_orders o WHERE o.issue_id=\'issue-02\' AND o.status=\'paid\' ' +
      'AND NOT EXISTS(SELECT 1 FROM transfer_prior_orders t WHERE t.id=o.id) AND (' +
      'o.amount_jpy<>1480 OR o.session_id IS NULL OR o.payment_intent_id IS NULL OR ' +
      'NOT EXISTS(SELECT 1 FROM commerce_webhook_events e WHERE e.order_id=o.id AND ' +
      'e.event_type IN (\'checkout.session.completed\',\'checkout.session.async_payment_succeeded\')))) AS unlinked, ' +
    'EXISTS(SELECT 1 FROM commerce_orders o WHERE o.issue_id=\'issue-02\' AND ' +
      'o.status=\'open\' AND o.expires_at < ?1 AND NOT EXISTS(SELECT 1 FROM transfer_prior_orders t WHERE t.id=o.id)) AS stale, ' +
    '(SELECT count(*) FROM commerce_orders WHERE issue_id=\'issue-02\' AND status=\'creating\' ' +
      'AND created_at BETWEEN ?1 AND ?2) AS stalled'
  ).bind(now - 3600000, now - 900000).first()
  expect(row?.live === 1, '本番の販売設定が無効です')
  expect(row.unlinked === 0, '支払済み注文と決済通知の記録が一致しません')
  expect(row.stale === 0, '有効期限を1時間以上過ぎても注文が未確定です')
  expect(row.stalled < 3, '購入手続きの作成が複数件滞っています')
}

export async function verifyAccess(db, now) {
  const paid = await db.prepare(
    'SELECT o.member_id FROM commerce_orders o JOIN member_accounts a ON a.id=o.member_id ' +
    'WHERE o.status=\'paid\' AND o.issue_id=\'issue-02\' AND a.suspended=0 AND a.email_confirmed_at IS NOT NULL ' +
    'AND NOT EXISTS(SELECT 1 FROM member_withdrawals w WHERE w.member_id=o.member_id) ' +
    'GROUP BY o.member_id ORDER BY max(o.updated_at) DESC LIMIT 3'
  ).all()
  expect(paid.success && Array.isArray(paid.results), '閲覧権限を照合できません')
  // Reuse the site's authorization decision, with a SELECT-only adapter. A
  // nonmember sentinel exercises the SQL even before the first paid order.
  const readOnly = { prepare(sql) {
    if (!/^SELECT\s/i.test(sql) || sql.includes(';')) throw Error('read-only')
    return db.prepare(sql)
  }}
  const app = {DB:readOnly, NOW:()=>now}
  expect(!await hasIssueAccess(app, 'dustline-health-no-account', 'issue-02'), '未購入時の権限判定が不正です')
  for (const row of paid.results) {
    expect(await hasIssueAccess(app, row.member_id, 'issue-02'), '支払済みの第2号に閲覧権限がありません')
  }
}

export function readerAndPaymentChecks(env, request = fetch, clock = Date.now, full = false) {
  return [
    ...editions.map(ed => [ed.title + 'PDF', () => verifyPDF(env.MAGAZINES, ed)]),
    ...editions.map(ed => [ed.title + '閲覧API', () => requireLogin(request, '/api/reader/' + ed.slug)]),
    ['マイライブラリ', () => requireLogin(request, '/api/library')],
    ['購入手続き', () => requireLogin(request, '/api/commerce/issue-checkout', true)],
    ['Stripe稼働状況', () => verifyStripe(request)],
    ['決済反映', () => verifyPayments(env.DB, clock())],
    ['購入後の閲覧権限', () => verifyAccess(env.DB, clock())],
    ...(full ? editions.map(ed => [ed.title + 'PDF全体', () => verifyFullPDF(env.MAGAZINES, ed)]) : []),
  ]
}
