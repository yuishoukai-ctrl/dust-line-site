import test from 'node:test'
import assert from 'node:assert/strict'
import {
  changeRecoveredPassword, isRecoveryPage, isRecoverySession, observeRecovery,
} from '../src/lib/passwordRecovery.js'

function setup() {
  let notify
  const calls = []
  const session = { user: { id: 'fixture' }, access_token: 'first' }
  const client = { auth: {
    onAuthStateChange(fn) { notify = fn },
    async getUser() { return { data: { user: session.user } } },
    async updateUser() { calls.push('update'); return { error: null } },
    async signOut({ scope }) { calls.push(scope) },
  } }
  observeRecovery(client)
  return { notify, client, session, calls }
}

test('a normal login or initial session cannot enter recovery via the page URL', async () => {
  assert.equal(isRecoveryPage(new URL('https://example.invalid/account/reset-password/?recovery=1')), true)
  assert.equal(isRecoveryPage(new URL('https://example.invalid/library/?recovery=1')), false)
  const { client, session, notify, calls } = setup()
  notify('INITIAL_SESSION', session)
  notify('SIGNED_IN', session)
  await assert.rejects(changeRecoveredPassword(client, session, 'fixture value'), /RECOVERY_REQUIRED/)
  assert.deepEqual(calls, [])
})

test('only an active recovery can be used, once, and logout is scoped to this session', async () => {
  const { client, session, notify, calls } = setup()
  notify('PASSWORD_RECOVERY', session)
  notify('INITIAL_SESSION', session)
  assert.equal(isRecoverySession(client, { ...session, access_token: 'different' }), false)
  await changeRecoveredPassword(client, session, 'fixture value')
  await assert.rejects(changeRecoveredPassword(client, session, 'fixture value'), /RECOVERY_REQUIRED/)
  assert.deepEqual(calls, ['update', 'local'])
})

test('a session change during verification cancels the update', async () => {
  const { client, session, notify, calls } = setup()
  notify('PASSWORD_RECOVERY', session)
  client.auth.getUser = async () => {
    notify('SIGNED_OUT', null)
    return { data: { user: session.user } }
  }
  await assert.rejects(changeRecoveredPassword(client, session, 'fixture value'), /RECOVERY_REQUIRED/)
  assert.deepEqual(calls, [])
})

test('only one of two simultaneous submissions can change a password', async () => {
  const { client, session, notify, calls } = setup()
  notify('PASSWORD_RECOVERY', session)
  const submit = () => changeRecoveredPassword(client, session, 'fixture value')
  const results = await Promise.allSettled([submit(), submit()])
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1)
  assert.deepEqual(calls, ['update', 'local'])
})

test('a rejected password permits a retry for the original active session', async () => {
  const { client, session, notify } = setup()
  notify('PASSWORD_RECOVERY', session)
  client.auth.updateUser = async () => ({ error: new Error('REJECTED') })
  client.auth.getSession = async () => ({ data: { session } })
  await assert.rejects(changeRecoveredPassword(client, session, 'fixture value'), /REJECTED/)
  assert.equal(isRecoverySession(client, session), true)
})

test('a different server-side user fails closed and consumes recovery state', async () => {
  const { client, session, notify, calls } = setup()
  notify('PASSWORD_RECOVERY', session)
  client.auth.getUser = async () => ({ data: { user: { id: 'other' } } })
  await assert.rejects(changeRecoveredPassword(client, session, 'fixture value'), /RECOVERY_REQUIRED/)
  assert.equal(isRecoverySession(client, session), false)
  assert.deepEqual(calls, [])
})
