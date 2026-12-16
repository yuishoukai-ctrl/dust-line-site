import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { contactRequest } from '../worker/contact.mjs'

function verify(headers) {
  assert.equal(headers.get('x-content-type-options'), 'nosniff')
  assert.equal(headers.get('x-frame-options'), 'DENY')
  assert.equal(headers.get('referrer-policy'), 'no-referrer')
  assert.equal(headers.get('strict-transport-security'), 'max-age=86400')
  assert.match(headers.get('permissions-policy'), /camera=\(\), microphone=\(\), geolocation=\(\)/)
  assert.match(headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.doesNotMatch(headers.get('content-security-policy'), /report-(uri|to)/)
}

test('site-wide protections coexist with no-store routes and self-hosted recovery scripts', async () => {
  const text = await readFile(new URL('../public/_headers', import.meta.url), 'utf8')
  const [global, ...specific] = text.trim().split(/\r?\n\s*\r?\n/).map(block => block.split(/\r?\n/))
  assert.equal(global[0], '/*')
  const headers = new Headers(global.slice(1).map(line => line.trim().split(/: /)))
  verify(headers)
  assert.match(headers.get('content-security-policy'), /object-src 'none'/)
  for (const path of ['/account/*', '/library/*', '/issues/*', '/magazine/issue-02/*']) {
    assert.ok(specific.some(([route, rule]) => route === path && rule.trim() === 'Cache-Control: no-store'))
  }
  for (const path of ['/account/reset-password/*', '/account/verify/*']) {
    assert.ok(specific.some(([route, rule]) => route === path && rule.includes("script-src 'self'")))
  }
})

test('JSON responses have their own protections, even when the method is rejected', async () => {
  const response = await contactRequest(new Request('https://example.invalid/api/contact'), {})
  assert.equal(response.status, 405)
  assert.equal(response.headers.get('allow'), 'POST')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  verify(response.headers)
})
