// The QA path retains its fixed origin and fictional address allowlist.
// The separate release entrypoint supplies this internal policy, never a request field.
export const memberPolicy = Symbol('member-policy')
const ORIGIN = 'https://dustline.test'
const SESSION = '__Host-dl-session'
const CHALLENGE = '__Host-dl-challenge'
const LINK_SECONDS = 600
const CODE_ATTEMPTS = 5
const SESSION_SECONDS = 86400
const TOKEN = /^[a-f0-9]{64}$/
const encoder = new TextEncoder()

function enabled(env) {
  return env?.MEMBERS_TEST_ONLY === '1' && env.MEMBER_ORIGIN === ORIGIN && env.DB
}

function testEmail(input) {
  const email = typeof input === 'string' ? input.trim().toLowerCase() : ''
  return email.length <= 254 && /^[a-z0-9._+-]{1,64}@(?:example\.com|(?:[a-z0-9-]+\.)+test)$/.test(email)
    ? email : null
}

// No HTTP route can import identities. Duplicate IDs and emails must be resolved manually.
export async function seedMemberForTest(env, { id, email, email_confirmed_at = null, suspended = false }) {
  email = testEmail(email)
  if (!enabled(env) || typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)
    || !email || typeof suspended !== 'boolean'
    || (email_confirmed_at !== null && (typeof email_confirmed_at !== 'string' || !Number.isFinite(Date.parse(email_confirmed_at))))) {
    throw new Error('Invalid test member')
  }
  await env.DB.prepare('INSERT INTO member_accounts (id,email,email_confirmed_at,suspended) VALUES (?,?,?,?)')
    .bind(id, email, email_confirmed_at, Number(suspended)).run()
}

function hex(bytes) {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

function randomToken() {
  return hex(crypto.getRandomValues(new Uint8Array(32)))
}

async function hash(token) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(token))))
}

function randomCode() {
  // Sample uniformly, including codes beginning with zero.
  const value = new Uint32Array(1)
  do { crypto.getRandomValues(value) } while (value[0] >= 4294000000)
  return String(value[0] % 1000000).padStart(6, '0')
}

// The 256-bit browser cookie is never stored in D1. A database copy alone
// cannot be used to test guesses for the six-digit code.
const codeProof = (browser, email, intent, code) =>
  hash(JSON.stringify(['dl-code-v1', browser, email, intent, code]))

// Keep both proofs on the same short-lived row so either method consumes both.
// Existing links use a bare digest. New challenges store a JSON binding in the
// same TEXT field, without migrating accounts or requiring a D1 schema change.
const binding = "CASE WHEN substr(browser_hash,1,1)='{' THEN browser_hash ELSE '{}' END"
const browserMatch = "COALESCE(json_extract(" + binding + ",'$.browser'),browser_hash)=?"

function cookieToken(request, key) {
  const entry = request.headers.get('Cookie')?.split(';').map(x => x.trim()).find(x => x.startsWith(key + '='))
  const value = entry?.slice(key.length + 1)
  return TOKEN.test(value) ? value : null
}

function cookie(key, value, age) {
  return key + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + age
}

function reply(status, body = { ok: false }, cookies = []) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' })
  for (const value of cookies) headers.append('Set-Cookie', value)
  return Response.json(body, { status, headers })
}

export async function getMember(request, env) {
  if ((!enabled(env) && !env?.[memberPolicy]) || new URL(request.url).origin !== (env[memberPolicy]?.origin ?? ORIGIN)) return null
  const token = cookieToken(request, SESSION)
  if (!token) return null
  return env.DB.prepare(
    'SELECT a.id, a.email, a.email_confirmed_at FROM member_sessions s ' +
    'JOIN member_accounts a ON a.id=s.member_id AND a.email=s.email ' +
    'WHERE s.session_hash=? AND s.expires_at>unixepoch() AND a.suspended=0 AND a.email_confirmed_at IS NOT NULL'
  ).bind(await hash(token)).first()
}

async function requestLink(request, env, { email, intent = 'login', consent }) {
  const policy = env[memberPolicy]
  email = policy ? policy.email(email) : testEmail(email)
  if (!email || !['login','signup'].includes(intent) || (intent === 'signup' && consent !== true)) return reply(400)
  if (intent === 'signup' && policy && !policy.allowSignup) return reply(503)
  if (typeof env.MAILER?.send !== 'function') return reply(503)
  const db = env.DB
  const browser = cookieToken(request, CHALLENGE) || randomToken()
  const token = randomToken()
  const digest = await hash(token)
  const code = randomCode()
  const proof = JSON.stringify({
    browser: await hash(browser), code: await codeProof(browser, email, intent, code), remaining: CODE_ATTEMPTS,
  })
  const statements = [
    db.prepare('DELETE FROM member_challenges WHERE expires_at <= unixepoch()'),
    db.prepare('DELETE FROM member_sessions WHERE expires_at <= unixepoch()'),
  ]
  if (intent === 'signup') {
    statements.push(db.prepare('INSERT INTO member_accounts(id,email) VALUES (?,?) ON CONFLICT(email) DO NOTHING')
      .bind(crypto.randomUUID(), email))
  }
  // Only one active challenge per identity. A duplicate request in the first minute
  // must keep the original browser binding and must not invalidate the previous link.
  statements.push(db.prepare(
    'INSERT INTO member_challenges(token_hash,browser_hash,member_id,email,intent,created_at,expires_at) ' +
    'SELECT ?,?,id,email,?,unixepoch(),unixepoch()+? FROM member_accounts WHERE email=? AND suspended=0 ' +
    "AND ((email_confirmed_at IS NULL AND ?='signup') OR (email_confirmed_at IS NOT NULL AND ?='login')) " +
    'ON CONFLICT(member_id) DO UPDATE SET token_hash=excluded.token_hash,browser_hash=excluded.browser_hash,' +
    'email=excluded.email,intent=excluded.intent,created_at=excluded.created_at,expires_at=excluded.expires_at ' +
    'WHERE member_challenges.created_at <= unixepoch()-60 RETURNING member_id'
  ).bind(digest, proof, intent, LINK_SECONDS, email, intent, intent))
  const issued = (await db.batch(statements)).at(-1).results.length
  if (issued) {
    const url = (policy ? policy.origin + '/account/verify/' : ORIGIN + '/account/callback/') + '#token=' + token
    try {
      await env.MAILER.send({
        to: email, subject: (policy ? 'DUSTLINE ' : '【テスト】DUSTLINE ') + (intent === 'signup' ? '会員登録' : 'ログイン'),
        text: [
          'DUST LINE ' + (intent === 'signup' ? '無料会員登録' : 'ログイン') + 'の認証コード',
          '', code, '',
          '10分以内に、メールを申請した画面に戻ってコードを入力してください。',
          'Instagramから開いた場合は、Instagramに戻って入力してください。',
          '', '同じブラウザで次のリンクを開いても認証できます。', url, '',
          'コードとリンクはどちらか一度だけ使えます。第三者には教えないでください。',
          '心当たりがない場合は、このメールを破棄してください。',
        ].join('\n'),
        url,
      })
    } catch {
      await db.prepare('DELETE FROM member_challenges WHERE token_hash=?').bind(digest).run()
    }
  }
  return reply(202, { ok: true }, [cookie(CHALLENGE, browser, LINK_SECONDS)])
}

async function consumeCode(env, browser, { email, intent, code }) {
  const policy = env[memberPolicy]
  email = policy ? policy.email(email) : testEmail(email)
  if (!email || !['login', 'signup'].includes(intent) || typeof code !== 'string' || !/^[0-9]{6}$/.test(code) ||
      (intent === 'signup' && policy && !policy.allowSignup)) return null
  const remaining = "json_extract(" + binding + ",'$.remaining')"
  const eligible = 'member_id=(SELECT id FROM member_accounts WHERE email=?) AND email=? AND intent=? AND ' +
    browserMatch + ' AND expires_at>unixepoch() AND ' + remaining + '>0'
  const args = [email, email, intent, await hash(browser)]
  // D1 executes the batch in one transaction. On success no row remains to
  // charge. On failure only this browser's matching code loses an attempt.
  const [consumed] = await env.DB.batch([
    env.DB.prepare('DELETE FROM member_challenges WHERE ' + eligible +
      " AND json_extract(" + binding + ",'$.code')=? RETURNING member_id,email,intent,created_at")
      .bind(...args, await codeProof(browser, email, intent, code)),
    env.DB.prepare("UPDATE member_challenges SET browser_hash=json_set(browser_hash,'$.remaining'," +
      remaining + '-1) WHERE ' + eligible).bind(...args),
  ])
  return consumed.results[0]
}

async function verify(request, env, body) {
  const browser = cookieToken(request, CHALLENGE)
  if (!browser || ('token' in body && 'code' in body)) return reply(401)
  const db = env.DB
  let link
  if ('code' in body) {
    link = await consumeCode(env, browser, body)
  } else {
    if (typeof body.token !== 'string' || !TOKEN.test(body.token)) return reply(401)
    link = await db.prepare(
      'DELETE FROM member_challenges WHERE token_hash=? AND ' + browserMatch + ' AND expires_at>unixepoch() ' +
      "AND (intent='login' OR ?=1) RETURNING member_id,email,intent,created_at"
    ).bind(await hash(body.token), await hash(browser), Number(!env[memberPolicy] || env[memberPolicy].allowSignup === true)).first()
  }
  if (!link) return reply(401)
  if (link.intent === 'signup') {
    const confirmed = await db.prepare(
      'UPDATE member_accounts SET email_confirmed_at=?, signup_consented_at=? ' +
      'WHERE id=? AND email=? AND suspended=0 AND email_confirmed_at IS NULL RETURNING id'
    ).bind(new Date().toISOString(), new Date(link.created_at * 1000).toISOString(), link.member_id, link.email).first()
    if (!confirmed) return reply(401)
  }
  const session = randomToken()
  const issue = db.prepare(
    'INSERT INTO member_sessions(session_hash,member_id,email,expires_at) ' +
    'SELECT ?,id,email,unixepoch()+? FROM member_accounts ' +
    'WHERE id=? AND email=? AND suspended=0 AND email_confirmed_at IS NOT NULL RETURNING member_id'
  ).bind(await hash(session), SESSION_SECONDS, link.member_id, link.email)
  const read = db.prepare(
    'SELECT id,email,email_confirmed_at FROM member_accounts WHERE id=? AND email=? AND suspended=0 AND email_confirmed_at IS NOT NULL'
  ).bind(link.member_id, link.email)
  const [issued, account] = await db.batch([issue, read])
  const member = issued.results.length && account.results[0]
  if (!member) return reply(401)
  await revokeBrowser(request, db)
  return reply(200, { member }, [cookie(SESSION, session, SESSION_SECONDS), cookie(CHALLENGE, '', 0)])
}

async function revokeBrowser(request, db) {
  const session = cookieToken(request, SESSION)
  const browser = cookieToken(request, CHALLENGE)
  const statements = []
  if (session) statements.push(db.prepare('DELETE FROM member_sessions WHERE session_hash=?').bind(await hash(session)))
  if (browser) statements.push(db.prepare('DELETE FROM member_challenges WHERE ' + browserMatch).bind(await hash(browser)))
  if (statements.length) await db.batch(statements)
}

async function logout(request, env) {
  await revokeBrowser(request, env.DB)
  return reply(200, { ok: true }, [cookie(SESSION, '', 0), cookie(CHALLENGE, '', 0)])
}

export async function readBody(request) {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return null
  const reader = request.body?.getReader()
  if (!reader) return null
  const bytes = new Uint8Array(4096)
  let length = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (length + value.length > bytes.length) {
      await reader.cancel()
      return null
    }
    bytes.set(value, length)
    length += value.length
  }
  const body = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)))
  return body && typeof body === 'object' && !Array.isArray(body) ? body : null
}

export async function handleMembers(request, env) {
  const url = new URL(request.url)
  const expectedOrigin = env?.[memberPolicy]?.origin ?? ORIGIN
  if ((!enabled(env) && !env?.[memberPolicy]) || url.origin !== expectedOrigin || !/^\/api\/members\/(request|verify|me|logout|withdraw)$/.test(url.pathname)) {
    return reply(404)
  }
  const action = url.pathname.split('/').at(-1)
  if (request.method !== (action === 'me' ? 'GET' : 'POST')) return reply(405)
  const origin = request.headers.get('Origin')
  if ((origin !== null || request.method === 'POST') && origin !== expectedOrigin) return reply(403)
  try {
    if (action === 'me') return reply(200, { member: await getMember(request, env) })
    const body = await readBody(request).catch(() => null)
    if (!body) return reply(400)
    if (action === 'request') return await requestLink(request, env, body)
    if (action === 'verify') return await verify(request, env, body)
    if (action === 'logout') return await logout(request, env)
    const member = await getMember(request, env)
    if (!member) return reply(401)
    const inserted = await env.DB.prepare(
      'INSERT INTO member_withdrawals(member_id) VALUES (?) ON CONFLICT(member_id) DO NOTHING RETURNING member_id'
    ).bind(member.id).first()
    // A request is not a deletion. Only the first committed request may notify the QA inbox.
    if (inserted && env.onWithdrawal) await env.onWithdrawal(member)
    return reply(202, { ok: true })
  } catch {
    return reply(503)
  }
}
