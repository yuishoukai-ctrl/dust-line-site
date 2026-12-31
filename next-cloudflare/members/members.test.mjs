import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { getMember, handleMembers, seedMemberForTest } from './index.mjs'

const origin = 'https://dustline.test'
const outbox = []
const env = {
  MEMBERS_TEST_ONLY: '1', MEMBER_ORIGIN: origin,
  MAILER: { async send(message) { outbox.push(message) } },
}
const confirmed = {
  id: '1344e52e-3d26-4f82-a55e-e5c3992295af',
  email: 'confirmed@example.test', email_confirmed_at: '2026-09-16T01:23:00.000Z',
}
const pending = { id: 'pending', email: 'pending@example.test' }
const frozen = { ...confirmed, suspended: true, id: 'frozen', email: 'frozen@example.test' }

let mf
before(async () => {
  mf = new Miniflare(convertV4MiniflareOptions({
    d1Databases: ['DB'], d1Persist: false, host: '127.0.0.1', port: 0,
    modules: true, script: 'export default { fetch(){ return new Response() } }',
  }))
  env.DB = await mf.getD1Database('DB')
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  await env.DB.batch(schema.split(';').map(s => s.trim()).filter(Boolean).map(s => env.DB.prepare(s)))
  for (const row of [confirmed, pending, frozen]) await seedMemberForTest(env, row)
})
after(async () => { await mf?.dispose() })

function req(action, data = {}, cookie = '', custom = {}) {
  const headers = { 'Content-Type': 'application/json', Origin: origin, Cookie: cookie, ...custom }
  return new Request(origin + '/api/members/' + action,
    action === 'me' ? { headers } : { method: 'POST', headers, body: JSON.stringify(data) })
}
const api = (...args) => handleMembers(req(...args), env)
const cookieOf = response => response.headers.getSetCookie()[0].split(';')[0]

function emailCode(mail) {
  assert.ok(mail.text.includes(mail.url))
  const codes = mail.text.replace(mail.url, '').match(/\b[0-9]{6}\b/g)
  assert.equal(codes?.length, 1)
  return codes[0]
}

async function link(email, intent = 'login') {
  const count = outbox.length
  const r = await api('request', { email, intent, consent: intent === 'signup' })
  assert.equal(r.status, 202)
  assert.deepEqual(await r.json(), { ok: true })
  assert.equal(outbox.length, count + 1)
  const mail = outbox.at(-1)
  assert.equal(mail.to, email.trim().toLowerCase())
  assert.match(mail.url, /^https:\/\/dustline\.test\/account\/callback\/#token=[a-f0-9]{64}$/)
  return { token: mail.url.split('=')[1], browser: cookieOf(r), proof: { email: mail.to, intent, code: emailCode(mail) } }
}

test('既存会員のID維持、ブラウザー照合、同時使用防止、本人取得、ログアウト', async () => {
  const { token, browser, proof } = await link(confirmed.email.toUpperCase())
  assert.equal((await api('verify', { token })).status, 401)
  assert.equal((await api('verify', { token }, '__Host-dl-challenge=' + '2'.repeat(64))).status, 401)
  const challenge = await env.DB.prepare('SELECT * FROM member_challenges WHERE member_id=?').bind(confirmed.id).first()
  assert.ok(!JSON.stringify(challenge).includes(token))
  assert.ok(!JSON.stringify(challenge).includes(browser.split('=')[1]))
  assert.match(JSON.parse(challenge.browser_hash).code, /^[a-f0-9]{64}$/)
  assert.ok(!JSON.stringify(challenge).includes('"' + proof.code + '"'))
  assert.equal(challenge.expires_at - challenge.created_at, 600)
  const requests = await Promise.all([{ token }, { token }, proof].map(body => api('verify', body, browser)))
  assert.deepEqual(requests.map(r => r.status).sort(), [200, 401, 401])
  const res = requests.find(r => r.ok)
  assert.deepEqual((await res.json()).member, confirmed)
  assert.match(res.headers.get('Cache-Control'), /no-store/)
  assert.match(res.headers.getSetCookie()[0], /__Host-dl-session=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400/)
  const cookie = cookieOf(res)
  assert.deepEqual(await getMember(req('me', {}, cookie), env), confirmed)
  const saved = await env.DB.prepare('SELECT * FROM member_sessions WHERE member_id=?').bind(confirmed.id).first()
  assert.ok(!JSON.stringify(saved).includes(cookie.split('=')[1]))
  assert.equal((await api('verify', { token }, browser)).status, 401)
  assert.equal((await api('verify', proof, browser)).status, 401)
  assert.deepEqual(await (await api('me', {}, cookie)).json(), { member: confirmed })
  assert.equal((await api('logout', {}, cookie)).status, 200)
  assert.deepEqual(await (await api('me', {}, cookie)).json(), { member: null })
})

test('移行前に発行済みの認証は旧形式のハッシュでもリンクのみ有効', async () => {
  const { proof, token, browser } = await link(confirmed.email)
  const digest = createHash('sha256').update(browser.split('=')[1]).digest('hex')
  await env.DB.prepare('UPDATE member_challenges SET browser_hash=? WHERE member_id=?').bind(digest, confirmed.id).run()
  assert.equal((await api('verify', proof, browser)).status, 401)
  assert.equal((await api('verify', { token }, browser)).status, 200)
})

const wrongCode = proof => ({ ...proof, code: proof.code === '000000' ? '000001' : '000000' })

test('6桁コードは申請元・アドレス・目的に限定し、4回誤入力後も正解すればログインできる', async () => {
  const { proof, token, browser } = await link(confirmed.email)
  const other = '__Host-dl-challenge=' + '3'.repeat(64)
  for (const cookie of ['', other]) assert.equal((await api('verify', proof, cookie)).status, 401)
  for (const patch of [
    { email: frozen.email }, { email: 'missing@example.test' }, { intent: 'signup' },
    { code: Number(proof.code) }, { code: proof.code.slice(1) }, { code: proof.code + '0' },
    { code: '12345x' }, { token },
  ]) assert.equal((await api('verify', { ...proof, ...patch }, browser)).status, 401)
  for (let i = 0; i < 4; i++) assert.equal((await api('verify', wrongCode(proof), browser)).status, 401)
  const result = await api('verify', proof, browser)
  assert.equal(result.status, 200)
  assert.deepEqual(await getMember(req('me', {}, cookieOf(result)), env), confirmed)
  assert.equal((await api('verify', { token }, browser)).status, 401)
})

test('同時に5回誤入力したらコードのみ無効化し、メールリンクは使える', async () => {
  const { proof, token, browser } = await link(confirmed.email)
  const failures = await Promise.all(Array.from({ length: 5 }, () => api('verify', wrongCode(proof), browser)))
  for (const r of failures) assert.equal(r.status, 401)
  assert.equal((await api('verify', proof, browser)).status, 401)
  assert.equal((await api('verify', { token }, browser)).status, 200)
})

test('無料登録では同意した申請のコードでメールを確認し、リンクも同時に失効する', async () => {
  const email = 'code-signup@example.test'
  assert.equal((await api('request', { email, intent: 'signup' })).status, 400)
  const { proof, token, browser } = await link(email, 'signup')
  assert.equal((await api('verify', { ...proof, intent: 'login' }, browser)).status, 401)
  const result = await api('verify', proof, browser)
  assert.equal(result.status, 200)
  const member = await getMember(req('me', {}, cookieOf(result)), env)
  assert.equal(member.email, email)
  assert.ok(member.email_confirmed_at)
  const row = await env.DB.prepare('SELECT signup_consented_at FROM member_accounts WHERE email=?').bind(email).first()
  assert.ok(row.signup_consented_at)
  assert.equal((await api('verify', { token }, browser)).status, 401)
})

test('60秒以内の再申請で送信を重複させず、再発行後は以前のコードとリンクを使えない', async () => {
  const old = await link(confirmed.email)
  const size = outbox.length
  const repeat = await api('request', { email: confirmed.email, intent: 'login' }, old.browser)
  assert.equal(repeat.status, 202)
  assert.equal(outbox.length, size)
  await env.DB.prepare('UPDATE member_challenges SET created_at=unixepoch()-60 WHERE member_id=?').bind(confirmed.id).run()
  const fresh = await link(confirmed.email)
  assert.equal((await api('verify', old.proof, old.browser)).status, 401)
  assert.equal((await api('verify', { token: old.token }, old.browser)).status, 401)
  assert.equal((await api('verify', fresh.proof, fresh.browser)).status, 200)
})

test('登録済み、未確認、停止済み、未登録の各状態で申請結果から有無を判別できない', async () => {
  const start = outbox.length
  for (const [email, intent] of [
    [confirmed.email, 'signup'], [pending.email, 'login'], [frozen.email, 'login'],
    [frozen.email, 'signup'], ['missing@example.test', 'login'],
  ]) {
    const r = await api('request', { email, intent, consent: true })
    assert.equal(r.status, 202)
    assert.deepEqual(await r.json(), { ok: true })
    assert.ok(cookieOf(r))
  }
  assert.equal(outbox.length, start)
  await assert.rejects(seedMemberForTest(env, { ...confirmed, id: 'other-id' }))
})

test('登録には同意とリンク確認が必要。既存未確認IDも維持し、再申請の連打を抑える', async () => {
  for (const email of [pending.email, 'new@example.test']) {
    assert.equal((await api('request', { email, intent: 'signup' })).status, 400)
    const { token, browser } = await link(email, 'signup')
    const initial = outbox.length
    const repeat = await api('request', { email, intent: 'signup', consent: true }, browser)
    assert.equal(cookieOf(repeat), browser)
    assert.equal(outbox.length, initial)
    const result = await api('verify', { token }, browser)
    assert.equal(result.status, 200)
    const { member } = await result.json()
    assert.equal(member.email, email)
    if (email === pending.email) assert.equal(member.id, pending.id)
    else assert.match(member.id, /^[a-f0-9-]{36}$/)
    assert.ok(member.email_confirmed_at)
    const row = await env.DB.prepare('SELECT signup_consented_at FROM member_accounts WHERE email=?').bind(email).first()
    assert.ok(row.signup_consented_at)
  }
})

test('期限切れのリンクとセッション、申請後・ログイン後の停止、メール変更は無効', async () => {
  for (const [i, change] of [
    'UPDATE member_challenges SET expires_at=unixepoch() WHERE member_id=?',
    'UPDATE member_accounts SET suspended=1 WHERE id=?',
    "UPDATE member_accounts SET email='changed@example.test' WHERE id=?",
    'UPDATE member_sessions SET expires_at=unixepoch() WHERE member_id=?',
    'UPDATE member_accounts SET suspended=1 WHERE id=?',
    'UPDATE member_accounts SET email_confirmed_at=NULL WHERE id=?',
  ].entries()) {
    const row = { ...confirmed, id: 'stale-' + i, email: 'stale' + i + '@example.test' }
    await seedMemberForTest(env, row)
    const { token, browser, proof } = await link(row.email)
    if (i < 3) {
      await env.DB.prepare(change).bind(row.id).run()
      if (i === 0) assert.equal((await api('verify', proof, browser)).status, 401)
      assert.equal((await api('verify', { token }, browser)).status, 401)
    } else {
      const response = await api('verify', { token }, browser)
      assert.equal(response.status, 200)
      await env.DB.prepare(change).bind(row.id).run()
      assert.equal(await getMember(req('me', {}, cookieOf(response)), env), null)
    }
  }
})

test('退会申請は本人のみ。同一申請を重複させず、会員を自動で削除しない', async () => {
  assert.equal((await api('withdraw', { id: frozen.id })).status, 401)
  const { token, browser } = await link(confirmed.email)
  const cookie = cookieOf(await api('verify', { token }, browser))
  for (let i = 0; i < 2; i++) {
    assert.equal((await api('withdraw', { id: frozen.id }, cookie)).status, 202)
  }
  const { results } = await env.DB.prepare('SELECT member_id FROM member_withdrawals').all()
  assert.deepEqual(results, [{ member_id: confirmed.id }])
  assert.deepEqual(await getMember(req('me', {}, cookie), env), confirmed)
})

test('異なるOrigin、本番ホスト、無効な設定、対象外アドレス、大きすぎる本文を拒否', async () => {
  const count = outbox.length
  for (const Origin of ['https://other.test', 'null', '']) {
    assert.equal((await api('request', confirmed, '', { Origin })).status, 403)
  }
  assert.equal((await handleMembers(new Request('https://other.test/api/members/me'), env)).status, 404)
  assert.equal((await handleMembers(req('request', confirmed), { ...env, MEMBERS_TEST_ONLY: '0' })).status, 404)
  assert.equal((await api('request', { email: 'fake@example.org' })).status, 400)
  assert.equal((await api('request', { ...confirmed, extra: 'a'.repeat(5000) })).status, 400)
  assert.equal((await api('request', confirmed, '', { 'Content-Type': 'text/plain' })).status, 400)
  assert.equal((await handleMembers(new Request(origin + '/api/members/verify?token=fake'), env)).status, 405)
  assert.equal(outbox.length, count)
})

test('メール処理が失敗した場合はリンクとコードを無効化し、詳細をレスポンスに含めない', async () => {
  let message
  const MAILER = { async send(mail) { message = mail; throw Error('simulated') } }
  const response = await handleMembers(req('request', { email: confirmed.email }), { ...env, MAILER })
  assert.equal(response.status, 202)
  assert.deepEqual(await response.json(), { ok: true })
  const token = message.url.split('=')[1]
  assert.match(token, /^[a-f0-9]{64}$/)
  const proof = { email: confirmed.email, intent: 'login', code: emailCode(message) }
  assert.equal((await api('verify', proof, cookieOf(response))).status, 401)
  assert.equal((await api('verify', { token }, cookieOf(response))).status, 401)
})

test('同一ブラウザーの再ログインで前のセッションを破棄し、ログアウトで未使用リンクも失効', async () => {
  const first = await link(confirmed.email)
  const old = cookieOf(await api('verify', { token: first.token }, first.browser))
  const second = await link(confirmed.email)
  const current = cookieOf(await api('verify', { token: second.token }, second.browser + '; ' + old))
  assert.equal(await getMember(req('me', {}, old), env), null)
  assert.deepEqual(await getMember(req('me', {}, current), env), confirmed)
  const pending = await link(confirmed.email)
  assert.equal((await api('logout', {}, pending.browser + '; ' + current)).status, 200)
  assert.equal(await getMember(req('me', {}, current), env), null)
  assert.equal((await api('verify', pending.proof, pending.browser)).status, 401)
  assert.equal((await api('verify', { token: pending.token }, pending.browser)).status, 401)
})
