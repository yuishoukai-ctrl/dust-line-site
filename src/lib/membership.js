import { contactEndpoint } from './contact.js'

export const notificationsOff = { notify_new_issues: false, notify_events: false }
const fields = 'notify_new_issues,notify_events'
const openStatuses = ['requested', 'processing']

// Check the active account on the server as well as relying on row-level policies.
// An old tab must never apply its confirmation to a newly signed-in account.
async function currentMember(client, id) {
  const { data, error } = await client.auth.getUser()
  if (error || !id || data?.user?.id !== id || !data.user.email) throw new Error('SESSION_CHANGED')
  return data.user
}

async function openRequest(client, id) {
  const { data, error } = await client.from('account_deletion_requests').select('id,status')
    .eq('user_id', id).in('status', openStatuses).maybeSingle()
  if (error) throw error
  return data
}

export async function loadMembership(client, id) {
  await currentMember(client, id)
  const [request, profile] = await Promise.all([
    openRequest(client, id),
    client.from('profiles').select(fields).eq('id', id).maybeSingle(),
  ])
  if (profile.error) throw profile.error
  return { request, preferences: profile.data }
}

async function updatePreferences(client, id, { notify_new_issues, notify_events }) {
  if (typeof notify_new_issues !== 'boolean' || typeof notify_events !== 'boolean') throw new Error('INVALID_PREFERENCES')
  const { data, error } = await client.from('profiles')
    .update({ notify_new_issues, notify_events }).eq('id', id).select(fields).single()
  if (error || data?.notify_new_issues !== notify_new_issues || data?.notify_events !== notify_events) {
    throw new Error('PREFERENCES_NOT_SAVED')
  }
  return data
}

export async function savePreferences(client, id, preferences) {
  await currentMember(client, id)
  if ((preferences.notify_new_issues || preferences.notify_events) && await openRequest(client, id)) {
    throw new Error('WITHDRAWAL_PENDING')
  }
  return updatePreferences(client, id, preferences)
}

async function alertEditors(email, requestId) {
  // Informational only. The authenticated database row is the source of truth.
  const response = await fetch(contactEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      topic: 'membership', email,
      message: `マイライブラリからの退会申請です。\n受付番号：${requestId}\n申請一覧で状況をご確認ください。`,
    }),
    signal: AbortSignal.timeout(12000),
  })
  return response.ok && (await response.json()).ok === true
}

export async function requestWithdrawal(client, id) {
  const user = await currentMember(client, id)
  // A second tab may already have filed this request. Do not submit it again.
  const existing = await openRequest(client, id)
  if (existing) {
    const preferences = await updatePreferences(client, id, notificationsOff).catch(() => null)
    return { request: existing, preferences, notified: null }
  }
  // Only user_id is writable. The database supplies status and timestamps and
  // enforces one open request per member, including simultaneous submissions.
  let request
  let created = false
  try {
    const { data, error } = await client.from('account_deletion_requests')
      .insert({ user_id: user.id }).select('id,status').single()
    if (error || !data?.id || !openStatuses.includes(data.status)) throw new Error('REQUEST_NOT_SAVED')
    request = data
    created = true
  } catch (error) {
    // An insert may have succeeded even if its response was lost.
    request = await openRequest(client, id)
    if (!request) throw error
  }

  // Delivery failures must never turn a persisted application into a failed one.
  const [preferences, notified] = await Promise.all([
    updatePreferences(client, id, notificationsOff).catch(() => null),
    created ? alertEditors(user.email, request.id).catch(() => false) : null,
  ])
  return { request, preferences, notified }
}
