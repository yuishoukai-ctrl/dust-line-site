import { canvasPixelRatio } from './pdf-viewer.js'

// Commit pixels and link data only after every page in this view has finished.
export async function renderBufferedPages({
  layout, visibleCanvas, deviceRatio, isActive, onTask, beforeCommit,
  createCanvas = () => document.createElement('canvas'),
}) {
  const buffer = createCanvas()
  const ratio = canvasPixelRatio(layout.width, layout.height, deviceRatio)
  buffer.width = Math.max(1, Math.floor(layout.width * ratio))
  buffer.height = Math.max(1, Math.floor(layout.height * ratio))
  const paired = layout.sheets.length > 1
  const tile = paired ? createCanvas() : buffer
  const annotations = []
  try {
    const context = buffer.getContext('2d')
    if (paired) {
      context.fillStyle = '#fff'
      context.fillRect(0, 0, buffer.width, buffer.height)
    }
    for (const sheet of layout.sheets) {
      const { page, viewport, left } = sheet
      const x = Math.floor(left * ratio)
      if (paired) {
        // Round both edges in the same coordinate system to avoid a seam at the fold.
        tile.width = Math.max(1, Math.floor((left + viewport.width) * ratio) - x)
        tile.height = Math.max(1, Math.floor(viewport.height * ratio))
      }
      const task = page.render({
        canvasContext: tile.getContext('2d'), viewport,
        transform: [tile.width / viewport.width, 0, 0, tile.height / viewport.height, 0, 0],
      })
      onTask(task)
      await task.promise
      if (!isActive()) return null
      annotations.push(await page.getAnnotations())
      if (!isActive()) return null
      if (paired) context.drawImage(tile, x, 0)
    }
    const visible = visibleCanvas.getContext('2d')
    if (!visible) throw new Error('Canvas display context is unavailable')
    beforeCommit()
    visibleCanvas.width = buffer.width
    visibleCanvas.height = buffer.height
    visibleCanvas.style.width = `${layout.width}px`
    visibleCanvas.style.height = `${layout.height}px`
    visible.drawImage(buffer, 0, 0)
    return annotations
  } finally {
    if (paired) { tile.width = 0; tile.height = 0 }
    buffer.width = 0
    buffer.height = 0
  }
}
