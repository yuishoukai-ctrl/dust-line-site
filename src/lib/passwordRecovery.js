// A recovery link should neither reuse an existing login nor sign other tabs
// into the account named by the link. The server still authorizes the update.
const recoveries = new WeakMap()

export function isRecoveryPage(location) {
  return /^\/account\/reset-password\/?$/.test(location?.pathname)
    && new URLSearchParams(location.search).get('recovery') === '1'
}

export function observeRecovery(client) {
  // Subscribe at client initialization. The SDK can finish processing the link
  // before React mounts, and INITIAL_SESSION alone is not a recovery event.
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY' && session?.user?.id && session.access_token) {
      recoveries.set(client, session)
    } else if (!['INITIAL_SESSION', 'SIGNED_IN'].includes(event) || !isRecoverySession(client, session)) {
      recoveries.delete(client)
    }
  })
}

export function isRecoverySession(client, session) {
  const recovery = recoveries.get(client)
  return Boolean(recovery && recovery.user.id === session?.user?.id
    && recovery.access_token === session.access_token)
}

export async function changeRecoveredPassword(client, session, password) {
  if (!isRecoverySession(client, session)) throw new Error('RECOVERY_REQUIRED')
  const { data, error } = await client.auth.getUser()
  if (error || data?.user?.id !== session.user.id || !isRecoverySession(client, session)) {
    recoveries.delete(client)
    throw new Error('RECOVERY_REQUIRED')
  }
  // Consume before starting the write so even simultaneous submits cannot
  // both pass. Allow a retry after a rejected password on the same login.
  recoveries.delete(client)
  const result = await client.auth.updateUser({ password })
  if (result.error) {
    const current = await client.auth.getSession()
    if (!current.error && current.data?.session?.access_token === session.access_token) {
      recoveries.set(client, session)
    }
    throw result.error
  }
  // Only the temporary, in-memory login belongs to this flow.
  await client.auth.signOut({ scope: 'local' }).catch(() => {})
}
