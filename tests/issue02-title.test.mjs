import assert from 'node:assert/strict'
import test from 'node:test'
import { withIssueTitle } from '../next-cloudflare/cutover/issue02-title.mjs'

const key = 'issue-02/v49.pdf'
const metadata = { size: 34_327_130, etag: '13b550439e35cf2e3651863a5d0e844b' }

test('the title correction only applies to the exact second-issue file', () => {
  for (const [name, object] of [
    ['issue-01/v23.pdf', metadata], ['issue-02/v50.pdf', metadata],
    [key, { ...metadata, size: 0 }], [key, { ...metadata, etag: 'other' }],
  ]) assert.equal(withIssueTitle(name, object), object)
})

test('the PDF title can cross R2 chunks without changing any surrounding bytes or offsets', async () => {
  const field = text => '/Title<FEFF' + Buffer.from(text, 'utf16le').swap16().toString('hex').toUpperCase() + '>'
  const original = field('DUSTLINE 第2号 122ページ確認用軽量版 v49')
  const replacement = field('DUST LINE 第2号').padEnd(original.length)
  const prefix = '973 0 obj\n<<'
  const suffix = '/Author('
  const parts = [prefix + original.slice(0, 4), original.slice(4, 65), original.slice(65) + suffix]
  const first = new Uint8Array(25_885_928 - prefix.length)
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(first)
      for (const part of parts) controller.enqueue(Buffer.from(part))
      controller.close()
    }
  })
  const result = withIssueTitle(key, { ...metadata, body })
  assert.equal(result.size, metadata.size)
  const reader = result.body.getReader()
  assert.equal((await reader.read()).value, first)
  let output = ''
  for (const part of parts) {
    const { value } = await reader.read()
    assert.equal(value.length, part.length)
    output += Buffer.from(value).toString()
  }
  assert.equal(output, prefix + replacement + suffix)
  assert.ok((await reader.read()).done)
})

test('closing the reader cancels the private R2 stream', async () => {
  let stopped
  const body = new ReadableStream({ cancel(reason) { stopped = reason } })
  await withIssueTitle(key, { ...metadata, body }).body.cancel('left page')
  assert.equal(stopped, 'left page')
})
