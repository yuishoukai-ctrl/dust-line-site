import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readerConfig } from '../scripts/prepare-reader.mjs'

const base = JSON.parse(await readFile(new URL('../wrangler.json', import.meta.url), 'utf8'))
const env = {
  VITE_R2_ISSUES: 'issue-01',
  VITE_SUPABASE_URL: 'https://vndhldmmhvmpqvaizqci.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'sb_publishable_test',
  UNRELATED_VALUE: 'never-copy',
}

test('R2 remains optional, reversible, and scoped to selected issue keys', () => {
  assert.equal(readerConfig(base, {}), base)
  const first = readerConfig(base, env)
  assert.deepEqual(first.assets.run_worker_first, ['/api/contact', '/api/reader/*'])
  assert.deepEqual(first.r2_buckets, [{ binding: 'MAGAZINES', bucket_name: 'dustline-magazines' }])
  assert.equal(first.vars.R2_ISSUE_01_KEY, 'issue-01/v23.pdf')
  assert.ok(!first.vars.R2_ISSUE_02_KEY)
  assert.equal(first.vars.SUPABASE_PUBLISHABLE_KEY, env.VITE_SUPABASE_ANON_KEY)
  assert.ok(!JSON.stringify(first).includes('never-copy'))
  const both = readerConfig(base, { ...env, VITE_R2_ISSUES: 'issue-01,issue-02' })
  assert.equal(both.vars.R2_ISSUE_02_KEY, 'issue-02/v49.pdf')
  assert.deepEqual(base.assets.run_worker_first, ['/api/contact'])
  assert.equal(readerConfig(base, { VITE_R2_ISSUES: '' }), base)
})

test('invalid selection, non-public key and wrong auth origin stop the build', () => {
  for (const list of ['issue-01,', 'issue-01,issue-01', 'issue-01, issue-02', '*', 'issue-03']) {
    assert.throws(() => readerConfig(base, { ...env, VITE_R2_ISSUES: list }))
  }
  for (const key of [undefined, 'secret', 'a.' + btoa('{"role":"service_role"}').replace(/=/g, '') + '.b']) {
    assert.throws(() => readerConfig(base, { ...env, VITE_SUPABASE_ANON_KEY: key }))
  }
  assert.throws(() => readerConfig(base, { ...env, VITE_SUPABASE_URL: 'https://other.supabase.co' }))
})
