import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { transformWithOxc } from 'vite'
import * as react from 'react'
import * as jsx from 'react/jsx-runtime'
import * as navigation from '../src/lib/member-navigation.js'

test('会員認証と購入のPOSTだけ送信元を保持し、GETはサイトのポリシーを継承する', async () => {
  const requests = []
  const context = vm.createContext({
    AbortSignal,
    fetch: async (path, options) => {
      requests.push(new Request(new URL(path, 'https://dustline.test'), options))
      return Response.json({ member: null })
    },
  })
  // Expose the shared request helper only in this isolated test module.
  const source = await readFile(new URL('../next-cloudflare/cutover/client.jsx', import.meta.url), 'utf8')
  const { code } = await transformWithOxc(source + '\nexport { api }', 'client.jsx', { jsx: { runtime: 'automatic' } })
  const client = new vm.SourceTextModule(code, { context })
  const imports = { react, 'react/jsx-runtime': jsx, '../../src/lib/member-navigation.js': navigation }
  await client.link(name => {
    const values = imports[name]
    assert.ok(values, `unexpected dependency ${name}`)
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context })
  })
  await client.evaluate()
  const { api, supabase } = client.namespace
  await api('members/request', { intent: 'login', email: 'reader@example.test' })
  await api('members/request', { intent: 'signup', email: 'new@example.test', consent: true })
  await api('members/verify', { token: 'test' })
  await supabase.functions.invoke('issue-checkout', { body: { action: 'checkout', issue_id: 'issue-02' } })
  await supabase.auth.getSession()

  assert.deepEqual(requests.map(r => [new URL(r.url).pathname, r.method, r.referrerPolicy]), [
    ['/api/members/request', 'POST', 'origin'],
    ['/api/members/request', 'POST', 'origin'],
    ['/api/members/verify', 'POST', 'origin'],
    ['/api/commerce/issue-checkout', 'POST', 'origin'],
    ['/api/members/me', 'GET', ''],
  ])
  for (const request of requests) {
    assert.equal(request.mode, 'same-origin')
    assert.equal(request.credentials, 'same-origin')
    assert.equal(request.redirect, 'error')
  }
})
