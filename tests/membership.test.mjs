import test from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { loadMembership, requestWithdrawal, savePreferences, notificationsOff } from '../src/lib/membership.js'
import { membershipPath, safeLocalReturnPath, authPath } from '../src/lib/member-navigation.js'

const origin = 'https://dustline.jp'
const id = 'local-reader'
const email = 'reader@example.org'
const pending = { id: 'local-ticket', status: 'requested' }
const enabled = { notify_new_issues: true, notify_events: true }

function fixture(t, options = {}) {
  const writes = [], alerts = []
  let row = options.request || null
  let profile = { ...enabled }
  // The real query builder, with both transports isolated from the network.
  async function rest(input, init) {
    const url = new URL(input)
    assert.equal(url.origin, 'https://local.invalid')
    const table = url.pathname.split('/').pop()
    const payload = init.body && JSON.parse(init.body)
    if (init.method !== 'GET') writes.push({ table, payload })
    if (table === 'profiles') {
      assert.equal(url.searchParams.get('id'), 'eq.' + id)
      if (init.method === 'PATCH') {
        if (options.blockProfile) return Response.json({ message: 'Denied' }, { status: 403 })
        profile = payload
        return Response.json(profile)
      }
      return Response.json([profile])
    }
    assert.equal(table, 'account_deletion_requests')
    if (init.method === 'GET') {
      assert.equal(url.searchParams.get('user_id'), 'eq.' + id)
      assert.equal(url.searchParams.get('status'), 'in.(requested,processing)')
      return Response.json(row ? [row] : [])
    }
    assert.equal(init.method, 'POST')
    if (options.deny) return Response.json({ message: 'Denied' }, { status: 403 })
    if (row) return Response.json({ code: '23505' }, { status: 409 })
    row = pending
    if (options.lost) throw new Error('Connection lost')
    return Response.json(row, { status: 201 })
  }
  const client = createClient('https://local.invalid', 'mock', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: rest },
  })
  client.auth.getUser = async () => ({ data: { user: options.changed ? { id: 'other', email } : { id, email } } })
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    alerts.push({ path, data: JSON.parse(init.body) })
    if (options.mailDown) throw new Error('Offline')
    return Response.json({ ok: true })
  })
  return { client, writes, alerts }
}

test('return from login keeps only the membership setting on this origin', () => {
  const login = new URL(authPath('/account/login/', membershipPath), origin)
  assert.equal(safeLocalReturnPath(login.searchParams.get('returnTo') + '&extra=discard#ignored', origin), membershipPath)
  assert.equal(safeLocalReturnPath('https://other.invalid' + membershipPath, origin), '/library/')
  assert.equal(safeLocalReturnPath('/library/?settings=other', origin), '/library/')
})

test('opening settings is read only, changes affect only notification columns', async t => {
  const { client, writes, alerts } = fixture(t)
  assert.deepEqual(await loadMembership(client, id), { request: null, preferences: enabled })
  assert.equal(writes.length, 0)
  const changes = { ...enabled, notify_events: false }
  assert.deepEqual(await savePreferences(client, id, { ...changes, id: 'other' }), changes)
  assert.deepEqual(await savePreferences(client, id, notificationsOff), notificationsOff)
  assert.deepEqual(writes, [changes, notificationsOff].map(payload => ({ table: 'profiles', payload })))
  assert.equal(alerts.length, 0)
})

test('an authenticated request stores only the member ID, opts out, alerts once and survives reload', async t => {
  const { client, writes, alerts } = fixture(t)
  const result = await requestWithdrawal(client, id)
  assert.deepEqual(result, { request: pending, preferences: notificationsOff, notified: true })
  assert.deepEqual(writes, [
    { table: 'account_deletion_requests', payload: { user_id: id } },
    { table: 'profiles', payload: notificationsOff },
  ])
  assert.equal(alerts[0].path, '/api/contact')
  assert.equal(alerts[0].data.email, email)
  assert.equal(alerts[0].data.topic, 'membership')
  assert.ok(alerts[0].data.message.includes(pending.id))
  assert.deepEqual(await loadMembership(client, id), { request: pending, preferences: notificationsOff })
  assert.deepEqual((await requestWithdrawal(client, id)).request, pending)
  assert.equal(alerts.length, 1)
})

test('a stale tab cannot write to another account', async t => {
  const { client, writes, alerts } = fixture(t, { changed: true })
  await assert.rejects(requestWithdrawal(client, id), /SESSION_CHANGED/)
  await assert.rejects(savePreferences(client, id, notificationsOff), /SESSION_CHANGED/)
  assert.deepEqual([writes, alerts], [[], []])
})

test('a second tab reuses an open request without touching purchases or sending another alert', async t => {
  const { client, writes, alerts } = fixture(t, { request: pending })
  const result = await requestWithdrawal(client, id)
  assert.deepEqual(result, { request: pending, preferences: notificationsOff, notified: null })
  assert.deepEqual(writes, [{ table: 'profiles', payload: notificationsOff }])
  assert.deepEqual(alerts, [])
})

test('concurrent withdrawals keep one receipt and never delete the account or its entitlements', async t => {
  const { client, writes, alerts } = fixture(t)
  const results = await Promise.all([requestWithdrawal(client, id), requestWithdrawal(client, id)])
  assert.deepEqual(results.map(result => result.request), [pending, pending])
  assert.equal(alerts.length, 1)
  assert.ok(writes.every(({ table }) => ['account_deletion_requests', 'profiles'].includes(table)))
})

test('denied insert never reports acceptance or changes preferences', async t => {
  const { client, writes, alerts } = fixture(t, { deny: true })
  await assert.rejects(requestWithdrawal(client, id))
  assert.equal(writes.length, 1)
  assert.equal(alerts.length, 0)
})

test('lost insert response is reconciled against the open request', async t => {
  const { client } = fixture(t, { lost: true })
  assert.deepEqual((await requestWithdrawal(client, id)).request, pending)
})

test('mail and preference failures do not erase a successful application', async t => {
  const { client } = fixture(t, { mailDown: true, blockProfile: true })
  assert.deepEqual(await requestWithdrawal(client, id), { request: pending, preferences: null, notified: false })
  await assert.rejects(savePreferences(client, id, notificationsOff))
})

test('a pending application blocks accidental resubscription', async t => {
  const { client, writes } = fixture(t, { request: { ...pending, status: 'processing' } })
  assert.equal((await loadMembership(client, id)).request.status, 'processing')
  await assert.rejects(savePreferences(client, id, enabled), /WITHDRAWAL_PENDING/)
  assert.equal(writes.length, 0)
})
