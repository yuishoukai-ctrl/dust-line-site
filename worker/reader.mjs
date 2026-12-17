const issueKeys = new Map([
  ['issue-01', 'R2_ISSUE_01_KEY'],
  ['issue-02', 'R2_ISSUE_02_KEY'],
])

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=86400',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

function reject(status) {
  const headers = new Headers(privateHeaders)
  if (status === 405) headers.set('Allow', 'GET')
  if (status === 401) headers.set('WWW-Authenticate', 'Bearer')
  return Response.json({ ok: false }, { status, headers })
}

export function isPublicKey(key) {
  if (typeof key !== 'string') return false
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true
  // A legacy anon key is also public. Inspect its role only as a configuration
  // guard. The Auth endpoint validates the caller, never a decoded JWT here.
  const jwt = /^[\w-]+\.([\w-]+)\.[\w-]+$/.exec(key)
  if (!jwt) return false
  try {
    const payload = jwt[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).role === 'anon'
  } catch {
    return false
  }
}

export async function authorizeSupabaseReader(request, env, issueSlug, fetchImpl = fetch) {
  const authorization = request.headers.get('Authorization')
  if (!authorization || !/^Bearer [\w.-]+$/i.test(authorization)) return 401
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: apikey } = env
  if (!issueKeys.has(issueSlug) || typeof url !== 'string'
      || !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url) || !isPublicKey(apikey)) return 503

  const origin = new URL(url).origin
  const headers = { apikey, Authorization: authorization }
  // Never follow redirects with a member token. Both checks reject all 3xx.
  const options = { redirect: 'manual', cache: 'no-store' }
  try {
    const auth = await fetchImpl(origin + '/auth/v1/user', { ...options, headers })
    if (auth.status === 401 || auth.status === 403) return 401
    if (auth.status !== 200) return 503
    const user = await auth.json()
    if (!user?.id || user.is_anonymous || !user.email_confirmed_at) return 403

    // Use the same user JWT for the database check so auth.uid() cannot be
    // substituted with a client-provided id, email or purchase flag.
    const access = await fetchImpl(origin + '/rest/v1/rpc/has_issue_access', {
      ...options,
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requested_issue_id: issueSlug }),
    })
    if (access.status === 401 || access.status === 403) return access.status
    if (access.status !== 200) return 503
    return (await access.json()) === true ? 200 : 403
  } catch {
    return 503
  }
}

export async function readerRequest(request, env, authorize = authorizeSupabaseReader) {
  const url = new URL(request.url)
  const slug = /^\/api\/reader\/(issue-0[12])$/.exec(url.pathname)?.[1]
  if (!slug || url.search) return reject(404)
  if (request.method !== 'GET') return reject(405)
  const origin = request.headers.get('Origin')
  const site = request.headers.get('Sec-Fetch-Site')
  if ((origin && origin !== url.origin) || (site && site !== 'same-origin' && site !== 'none')) return reject(403)

  try {
    const key = env[issueKeys.get(slug)]
    if (typeof key !== 'string' || !key.startsWith(slug + '/')
        || !/\.pdf$/i.test(key) || /[\\\x00-\x1f?#%]/.test(key)
        || key.split('/').some(part => !part || part === '.' || part === '..')
        || !env.MAGAZINES) return reject(503)

    const status = await authorize(request, env, slug)
    if (status !== 200) return reject(status === 401 || status === 403 ? status : 503)

    const object = await env.MAGAZINES.get(key)
    if (!object?.body || object.size === 0) return reject(503)
    const headers = new Headers(privateHeaders)
    headers.set('Content-Type', 'application/pdf')
    headers.set('Content-Disposition', 'inline; filename="' + slug + '.pdf"')
    if (Number.isSafeInteger(object.size)) headers.set('Content-Length', String(object.size))
    return new Response(object.body, { headers })
  } catch {
    return reject(503)
  }
}
