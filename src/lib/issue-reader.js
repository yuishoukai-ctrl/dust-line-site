import { canReadIssue } from '../member-content.js'

export const PDF_URL_TTL_SECONDS = 600

export function downloadIssuePdf(blob, slug) {
  // Navigating this tab to a blob URL can destroy its owner before Chrome saves it.
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  try {
    link.href = url
    link.download = `DUSTLINE_${slug}.pdf`
    document.body.appendChild(link)
    link.click()
  } finally {
    link.remove()
    // Let the browser start the transfer before releasing the temporary URL.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}

export class IssueReaderError extends Error {
  constructor(code) {
    super(code)
    this.name = 'IssueReaderError'
    this.code = code
  }
}

function validPdfPath(path, slug) {
  return typeof path === 'string'
    && path.startsWith(`${slug}/`)
    && /\.pdf$/i.test(path)
    && !/[\\\x00-\x1f?#%]/.test(path)
    && path.split('/').every((segment) => segment && segment !== '.' && segment !== '..')
}

async function loadWorkerPdf(client, slug, signal) {
  if (!['issue-01', 'issue-02'].includes(slug)) throw new IssueReaderError('NOT_READY')
  // getSession supplies the token only. The Worker verifies it with Auth and
  // checks access for this specific issue before opening the private object.
  const { data, error } = await client.auth.getSession()
  const session = data?.session
  const cookie = client.usesMemberCookie === true
  if (error || !session?.user?.id || (!cookie && !session.access_token)) throw new IssueReaderError('AUTH_REQUIRED')
  if (!session.user.email_confirmed_at) throw new IssueReaderError('EMAIL_UNCONFIRMED')

  const endpoint = new URL('/api/reader/' + slug, window.location.origin)
  const timeout = AbortSignal.timeout(180_000)
  try {
    const response = await fetch(endpoint, {
      headers: cookie ? {} : { Authorization: 'Bearer ' + session.access_token },
      mode: 'same-origin', credentials: cookie ? 'same-origin' : 'omit', redirect: 'error', cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    if (response.status === 401) throw new IssueReaderError('AUTH_REQUIRED')
    if (response.status === 403) throw new IssueReaderError('NO_ACCESS')
    if (response.status !== 200 || !/^application\/pdf(?:;|$)/i.test(response.headers.get('Content-Type'))) {
      throw new IssueReaderError('UNAVAILABLE')
    }
    const pdf = await response.blob()
    if (!pdf.size) throw new IssueReaderError('UNAVAILABLE')
    return pdf
  } catch (error) {
    if (error instanceof IssueReaderError) throw error
    throw new IssueReaderError('UNAVAILABLE')
  }
}

export async function loadIssuePdf(client, issue, { r2Issues = import.meta.env?.VITE_R2_ISSUES, signal } = {}) {
  if (!canReadIssue(issue)) throw new IssueReaderError('NOT_READY')
  if (!client) throw new IssueReaderError('UNAVAILABLE')
  if (client.usesMemberCookie === true || r2Issues?.split(',').some(slug => slug.trim() === issue.slug)) {
    return loadWorkerPdf(client, issue.slug, signal)
  }

  // Verify the user with Auth before requesting an issue. Storage RLS remains
  // the final authority; this check never grants a purchase or entitlement.
  const { data: auth, error: authError } = await client.auth.getUser()
  if (authError || !auth?.user) throw new IssueReaderError('AUTH_REQUIRED')
  if (!auth.user.email_confirmed_at) throw new IssueReaderError('EMAIL_UNCONFIRMED')

  const { data: record, error: issueError } = await client
    .from('issues')
    .select('id, storage_path, status')
    .eq('id', issue.slug)
    .maybeSingle()

  if (issueError) throw new IssueReaderError('UNAVAILABLE')
  if (!record) throw new IssueReaderError('NO_ACCESS')
  if (record.status !== 'published') throw new IssueReaderError('NOT_READY')
  if (record.id !== issue.slug || !validPdfPath(record.storage_path, issue.slug)) {
    throw new IssueReaderError('UNAVAILABLE')
  }

  const { data, error } = await client.storage
    .from('magazines')
    .createSignedUrl(record.storage_path, PDF_URL_TTL_SECONDS)
  if (error || !data?.signedUrl) throw new IssueReaderError('NO_ACCESS')
  const url = new URL(data.signedUrl)
  if (!['https:', 'http:'].includes(url.protocol)) throw new IssueReaderError('UNAVAILABLE')
  return url.href
}
