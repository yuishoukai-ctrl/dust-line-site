import assert from 'node:assert/strict'
import test from 'node:test'
import worker from '../worker/contact.mjs'
import { authorizeSupabaseReader, readerRequest } from '../worker/reader.mjs'
import { firstIssue } from '../src/member-content.js'
import { loadIssuePdf } from '../src/lib/issue-reader.js'

const origin = 'https://site.example'
const user = { id: 'local', email_confirmed_at: '2026-01-01T00:00:00Z' }
const token = 'local.only.test'
const auth = { Authorization: 'Bearer ' + token }
const secondIssue = { ...firstIssue, slug: 'issue-02' }
const client = { auth: { getSession: async () => ({ data: { session: { access_token: token, user } } }) } }

function request(path = 'issue-01', headers = auth, method = 'GET') {
  return new Request(origin + '/api/reader/' + path, { method, headers })
}

function fixture({ authResult, accessResult } = {}) {
  const calls = []
  const env = {
    SUPABASE_URL: 'https://testproject.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_local',
    R2_ISSUE_01_KEY: 'issue-01/first.pdf',
    R2_ISSUE_02_KEY: 'issue-02/second.pdf',
    MAGAZINES: { async get(key) {
      calls.push({ key })
      return new Response('%PDF-1.7\n' + key)
    } },
  }
  const fetchImpl = async (url, init) => {
    calls.push({ url, init })
    return url.endsWith('/auth/v1/user') ? (authResult ?? Response.json(user)) : (accessResult ?? Response.json(true))
  }
  const authorize = (req, config, slug) => authorizeSupabaseReader(req, config, slug, fetchImpl)
  return { env, calls, authorize }
}

function isPrivate(response, status) {
  assert.equal(response.status, status)
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
  assert.equal(response.headers.get('Cross-Origin-Resource-Policy'), 'same-origin')
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null)
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
}

test('Worker checks the same caller at Auth and RPC before streaming the selected issue', async () => {
  for (const slug of ['issue-01', 'issue-02']) {
    const { env, calls, authorize } = fixture()
    const response = await readerRequest(request(slug, { ...auth, Cookie: 'private=1', apikey: 'spoofed' }), env, authorize)
    isPrivate(response, 200)
    assert.equal(response.headers.get('Content-Type'), 'application/pdf')
    const key = slug === 'issue-01' ? env.R2_ISSUE_01_KEY : env.R2_ISSUE_02_KEY
    assert.equal(await response.text(), '%PDF-1.7\n' + key)
    assert.deepEqual(calls.map(call => call.url ?? call.key), [
      env.SUPABASE_URL + '/auth/v1/user',
      env.SUPABASE_URL + '/rest/v1/rpc/has_issue_access',
      key,
    ])
    for (const { init } of calls.slice(0, 2)) {
      assert.equal(init.headers.Authorization, auth.Authorization)
      assert.equal(init.headers.apikey, env.SUPABASE_PUBLISHABLE_KEY)
      assert.equal(init.headers.Cookie, undefined)
      assert.equal(init.redirect, 'manual')
      assert.equal(init.cache, 'no-store')
    }
    assert.equal(calls[1].init.method, 'POST')
    assert.deepEqual(JSON.parse(calls[1].init.body), { requested_issue_id: slug })
  }
})

test('Worker never reads a PDF for invalid, anonymous, unconfirmed or unentitled readers', async () => {
  for (const [options, status, count] of [
    [{ authResult: new Response(null, { status: 401 }) }, 401, 1],
    [{ authResult: Response.json({ id: user.id }) }, 403, 1],
    [{ authResult: Response.json({ ...user, is_anonymous: true }) }, 403, 1],
    [{ authResult: Response.redirect(origin) }, 503, 1],
    [{ authResult: new Response('{') }, 503, 1],
    [{ accessResult: Response.json(false) }, 403, 2],
    [{ accessResult: Response.json('true') }, 403, 2],
    [{ accessResult: Response.json({ allowed: true }) }, 403, 2],
    [{ accessResult: new Response('private database error', { status: 500 }) }, 503, 2],
  ]) {
    const { env, calls, authorize } = fixture(options)
    const response = await readerRequest(request('issue-02'), env, authorize)
    isPrivate(response, status)
    assert.deepEqual(await response.json(), { ok: false })
    assert.equal(calls.length, count)
    assert.equal(calls.some(call => call.key), false)
  }
})

test('Worker router rejects query tokens, other origins, unknown issue paths and missing authorization before fetch', async () => {
  const { env, calls } = fixture()
  for (const [input, status] of [
    [request('issue-01?token=local'), 404],
    [request('issue-03'), 404],
    [request('issue-01/first.pdf'), 404],
    [request('issue-01', {}, 'POST'), 405],
    [request('issue-01', { ...auth, Origin: 'https://third.example' }), 403],
    [request('issue-01', { 'Sec-Fetch-Site': 'cross-site' }), 403],
    [request('issue-01', {}), 401],
    [request('issue-01', { Authorization: 'Bearer bad token' }), 401],
  ]) isPrivate(await worker.fetch(input, env), status)
  assert.deepEqual(calls, [])
})

test('Worker rejects a foreign storage path, a non-Supabase destination or secret keys', async () => {
  const { env, calls, authorize } = fixture()
  const jwt = role => 'header.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.signature'
  for (const key of ['', 'issue-02/file.pdf', 'issue-01/../file.pdf', 'issue-01/other.html', 'issue-01/%2efile.pdf']) {
    isPrivate(await readerRequest(request(), { ...env, R2_ISSUE_01_KEY: key }, authorize), 503)
  }
  for (const key of ['', 'sb_secret_test', jwt('service_role'), 'opaque']) {
    isPrivate(await readerRequest(request(), { ...env, SUPABASE_PUBLISHABLE_KEY: key }, authorize), 503)
  }
  for (const url of ['http://local.supabase.co', 'https://test.supabase.co.fake.example', 'https://test.supabase.co@fake.example']) {
    isPrivate(await readerRequest(request(), { ...env, SUPABASE_URL: url }, authorize), 503)
  }
  assert.deepEqual(calls, [])
  isPrivate(await readerRequest(request(), { ...env, SUPABASE_PUBLISHABLE_KEY: jwt('anon') }, authorize), 200)
})

test('alternate reader can authorize a session cookie, but malformed decisions and missing R2 objects fail closed', async () => {
  const { env, calls } = fixture()
  const input = request('issue-01', { Cookie: 'session=local' })
  for (const result of [null, true, '200', undefined]) isPrivate(await readerRequest(input, env, () => result), 503)
  assert.deepEqual(calls, [])
  const authorize = async (req, config, slug) =>
    req.headers.get('Cookie') === 'session=local' && config === env && slug === 'issue-01' ? 200 : 403
  isPrivate(await readerRequest(input, env, authorize), 200)
  assert.deepEqual(calls, [{ key: env.R2_ISSUE_01_KEY }])
  env.MAGAZINES.get = async () => null
  isPrivate(await readerRequest(input, env, authorize), 503)
  env.MAGAZINES.get = async () => { throw new Error('private') }
  assert.deepEqual(await (await readerRequest(input, env, authorize)).json(), { ok: false })
})

function browser(t, fetchImpl) {
  const original = globalThis.window
  globalThis.window = { location: { origin } }
  t.after(() => { if (original) globalThis.window = original; else delete globalThis.window })
  return t.mock.method(globalThis, 'fetch', fetchImpl)
}

test('opted-in browser fetches the PDF as a Blob through the Worker, without forwarding credentials to another origin', async t => {
  const { env, authorize } = fixture()
  const send = browser(t, (url, init) => readerRequest(new Request(url, init), env, authorize))
  const pdf = await loadIssuePdf(client, secondIssue, { r2Issues: 'issue-01, issue-02', signal: new AbortController().signal })
  assert.equal(pdf.type, 'application/pdf')
  assert.equal(await pdf.text(), '%PDF-1.7\nissue-02/second.pdf')
  assert.equal(send.mock.callCount(), 1)
  const [url, init] = send.mock.calls[0].arguments
  assert.equal(url.href, origin + '/api/reader/issue-02')
  assert.deepEqual(init.headers, auth)
  assert.equal(init.credentials, 'omit')
  assert.equal(init.mode, 'same-origin')
  assert.equal(init.redirect, 'error')
  assert.equal(init.cache, 'no-store')
})

test('opted-in browser never falls back to Storage on denial, an HTML response, or an outage', async t => {
  const send = browser(t, async () => { throw new TypeError('network') })
  let legacyCalls = 0
  const guardedClient = { auth: { ...client.auth, getUser() { legacyCalls++ } } }
  const read = () => loadIssuePdf(guardedClient, firstIssue, { r2Issues: 'issue-01' })
  await assert.rejects(read(), { code: 'UNAVAILABLE' })
  for (const [response, code] of [
    [new Response(null, { status: 401 }), 'AUTH_REQUIRED'],
    [new Response(null, { status: 403 }), 'NO_ACCESS'],
    [new Response('spa', { headers: { 'Content-Type': 'text/html' } }), 'UNAVAILABLE'],
    [new Response('', { headers: { 'Content-Type': 'application/pdf' } }), 'UNAVAILABLE'],
  ]) {
    send.mock.mockImplementation(async () => response)
    await assert.rejects(read(), { code })
  }
  assert.equal(legacyCalls, 0)
  await assert.rejects(loadIssuePdf({ auth: { getUser: async () => ({ error: true }) } }, firstIssue, { r2Issues: 'issue-02' }), { code: 'AUTH_REQUIRED' })
  assert.equal(send.mock.callCount(), 5)
})
