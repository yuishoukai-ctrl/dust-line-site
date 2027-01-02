import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { config, editions } from '../next-cloudflare/release/target.mjs'

const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8')
const base = JSON.parse(await read('wrangler.json'))
const pins = editions.map(([key, bytes, sha]) => ({ key, bytes, sha, etag: 'a'.repeat(32) }))

test('only dashboard-managed domains, even for a manual Wrangler deploy', async () => {
  const monitor = JSON.parse(await read('scripts/monitor/cloudflare/wrangler.json'))
  for (const settings of [base, config(base, pins), monitor]) {
    assert.equal(settings.workers_dev, false)
    assert.equal(settings.preview_urls, false)
    for (const key of ['route', 'routes', 'env']) assert.ok(!(key in settings))
  }
})

test('release preparation stops for missing or overridden exposure settings', () => {
  for (const change of [
    { workers_dev: true }, { preview_urls: true }, { workers_dev: undefined },
    { preview_urls: undefined }, { route: 'test.invalid/*' }, { routes: ['test.invalid/*'] },
    { env: { staging: { workers_dev: true } } },
  ]) {
    assert.throws(() => config({ ...base, ...change }, pins), /UNEXPECTED_PUBLIC_ROUTE/)
  }
})

test('old Pages deployment needs an explicit manual rollback on main', async () => {
  const pages = await read('.github/workflows/deploy.yml')
  assert.doesNotMatch(pages, /^\s*push:/m)
  assert.match(pages, /github\.ref == 'refs\/heads\/main' && github\.event_name == 'workflow_dispatch' && vars\.SITE_HOSTING == 'github-pages'/)
})
