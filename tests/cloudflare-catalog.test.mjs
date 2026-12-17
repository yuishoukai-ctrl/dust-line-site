import assert from 'node:assert/strict'
import test from 'node:test'
import { dispatch } from '../next-cloudflare/cutover/worker.mjs'

const midnight = Date.parse('2026-12-25T00:00:00+09:00')
async function catalog(time, overrides = {}, flags = {}) {
  const state = { binding_id: 'fixture', mode: 'test', phase: 'active', price_id: 'price_local', ...flags }
  const env = {
    MEMBER_ORIGIN: 'https://store.test', MEMBER_API: 'on', CUTOVER_ID: 'fixture', SALES_ENABLED: '1',
    STRIPE_MODE: 'test', ISSUE_02_PRICE: 'price_local',
    STRIPE_RESTRICTED_KEY: 'rk_test_' + 'x'.repeat(16), STRIPE_WEBHOOK_SECRET: 'whsec_' + 'x'.repeat(16),
    MEMBER_EMAIL: {}, MEMBER_RATE_LIMIT: {},
    R2_ISSUE_02_KEY: 'issue-02/v49.pdf', ISSUE_02_ETAG: 'expected',
    MAGAZINES: { head: async () => ({ etag: 'expected', size: 34327130 }) },
    DB: { prepare: () => ({ first: async () => state }) },
    ...overrides,
  }
  const request = new Request('https://store.test/api/catalog/issue-02')
  const response = await dispatch(request, env, { now: () => time })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  return response.json()
}

test('第2号は日本時間の発売直前まで購入不可、午前0時に1,480円で販売開始', async () => {
  const before = await catalog(midnight - 1)
  assert.equal(before.published_at, '2026-12-24T15:00:00.000Z')
  assert.equal(before.status, 'upcoming')
  assert.equal(before.on_sale, false)
  const at = await catalog(midnight)
  assert.equal(at.status, 'published')
  assert.equal(at.price_jpy, 1480)
  assert.equal(at.currency, 'JPY')
  assert.equal(at.on_sale, true)
})

test('発売後も販売停止、価格不一致、誌面の変更、決済や認証の設定不備では販売しない', async () => {
  for (const change of [
    { SALES_ENABLED: '0' }, { ISSUE_02_PRICE: 'price_other' }, { ISSUE_02_ETAG: 'unexpected' },
    { MAGAZINES: { head: async () => null } }, { MEMBER_EMAIL: null },
    { STRIPE_RESTRICTED_KEY: undefined }, { STRIPE_WEBHOOK_SECRET: undefined },
  ]) assert.equal((await catalog(midnight + 1, change)).on_sale, false)
  assert.equal((await catalog(midnight, {}, { phase: 'pilot' })).on_sale, false)
})
