// Only for the verified issue-02/v49.pdf. Remove when the source PDF is replaced.
// Object 973 is the document Info dictionary. Keep its byte length and xref offsets.
const start = 25_885_928
const width = 128
const end = start + width
// UTF-16BE with BOM, "DUST LINE 第2号", padded outside the PDF string.
const title = new TextEncoder().encode('/Title<FEFF00440055005300540020004C0049004E004500207B2C003253F7>'.padEnd(width))

export function withIssueTitle(key, object) {
  if (key !== 'issue-02/v49.pdf' || object.etag !== '13b550439e35cf2e3651863a5d0e844b'
      || object.size !== 34_327_130) return object

  const reader = object.body.getReader()
  let offset = 0
  const body = new ReadableStream({
    async pull(controller) {
      const { value, done } = await reader.read()
      if (done) return controller.close()
      const next = offset + value.byteLength
      const left = Math.max(offset, start)
      const right = Math.min(next, end)
      // Most chunks pass through unchanged. The field may span several chunks.
      let bytes = value
      if (left < right) {
        bytes = new Uint8Array(value)
        bytes.set(title.subarray(left - start, right - start), left - offset)
      }
      offset = next
      controller.enqueue(bytes)
    },
    cancel(reason) { return reader.cancel(reason) },
  })
  return { body, size: object.size }
}
