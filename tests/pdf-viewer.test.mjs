import test from 'node:test'
import assert from 'node:assert/strict'
import { canvasPixelRatio, layoutPdfPages, pageLinks, pageRange, requestedPage, safePdfLink } from '../src/lib/pdf-viewer.js'

test('high-DPI and zoomed canvases stay under the phone memory bound', () => {
  for (const [width, height, deviceRatio] of [[366, 518, 3], [2200, 3113, 3], [4000, 5657, 4]]) {
    const ratio = canvasPixelRatio(width, height, deviceRatio)
    assert.ok(width * height * ratio * ratio <= 4_000_001)
    assert.ok(ratio <= 2)
  }
})
test('PDF annotation links cannot execute scripts or point at local files', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,example', 'file:///C:/private', '/account/', undefined]) {
    assert.equal(safePdfLink(value), '')
  }
  assert.equal(safePdfLink('https://dustline.jp/garage/'), 'https://dustline.jp/garage/')
  assert.equal(safePdfLink('mailto:info@example.com'), 'mailto:info@example.com')
})
test('page jump rejects fractional, non-numeric and out-of-issue pages', () => {
  for (const value of ['', 'abc', '0', '-1', '1.5', '131']) assert.equal(requestedPage(value, 130), null)
  assert.equal(requestedPage('130', 130), 130)
  assert.equal(requestedPage('1', 130), 1)
})

test('right-bound page turns and jumps preserve the cover, pairs and final unpaired page', () => {
  for (const [page, expected] of [[1,[1,1]], [2,[2,3]], [3,[2,3]], [117,[116,117]], [121,[120,121]], [122,[122,122]]]) {
    assert.deepEqual(pageRange(page, 122, true), expected)
    assert.deepEqual(pageRange(page, 122, false), [page,page])
  }
  assert.deepEqual(pageRange(1, 1, true), [1,1])
  assert.deepEqual(pageRange(3, 3, true), [2,3])
})

test('facing pages fit in height and keep their own link hotspots on the proper side', () => {
  const pdfPage = pageNumber => ({ pageNumber, getViewport: ({ scale }) => ({
    width: 400 * scale, height: 600 * scale,
    convertToViewportPoint: (x, y) => [x * scale, (600 - y) * scale],
  }) })
  const layout = layoutPdfPages([pdfPage(2), pdfPage(3)], 1600, 1, 600)
  assert.deepEqual([layout.width, layout.height], [800, 600])
  assert.deepEqual(layout.sheets.map(s => [s.page.pageNumber, s.left]), [[3,0], [2,400]])
  const annotation = { subtype: 'Link', id: 'A', dest: [9], rect: [0,0,200,300] }
  const [left, right] = layout.sheets.map(sheet => pageLinks([annotation], sheet, layout)[0])
  assert.deepEqual([left.style.left, right.style.left, right.style.width, right.style.height], ['0%', '50%', '25%', '50%'])
  assert.equal(right.style.top, '50%')
  assert.notEqual(left.id, right.id)
})
