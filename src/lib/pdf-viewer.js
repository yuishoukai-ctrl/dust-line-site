// Bound the canvas allocation even on high-DPI phones and when zoomed in.
export function canvasPixelRatio(width, height, deviceRatio = 1) {
  return Math.min(Math.max(deviceRatio, 1), 2, Math.sqrt(4_000_000 / (width * height)))
}

export function safePdfLink(value) {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

export function requestedPage(value, count) {
  const page = Number(value)
  return Number.isInteger(page) && page >= 1 && page <= count ? page : null
}

export function pageRange(page, count, spread) {
  if (!spread || page === 1) return [page, page]
  const first = page - page % 2
  return [first, Math.min(first + 1, count)]
}

// Pages are supplied in reading order. A right-bound spread puts the earlier page on the right.
export function layoutPdfPages(pages, width, zoom, maxHeight = Infinity) {
  const originals = pages.map(page => page.getViewport({ scale: 1 }))
  const baseWidth = originals.reduce((sum, view) => sum + view.width, 0)
  const baseHeight = Math.max(...originals.map(view => view.height))
  const scale = Math.min(width / baseWidth, maxHeight / baseHeight) * zoom
  let left = 0
  const sheets = [...pages].reverse().map(page => {
    const viewport = page.getViewport({ scale })
    const sheet = { page, viewport, left }
    left += viewport.width
    return sheet
  })
  return { width: left, height: baseHeight * scale, sheets }
}

export function pageLinks(annotations, sheet, layout) {
  const { page, viewport, left } = sheet
  return annotations.filter(item => item.subtype === 'Link' && (safePdfLink(item.url) || item.dest))
    .map(item => {
      const [leftEdge, bottomEdge, rightEdge, topEdge] = item.rect
      const [x1, y1] = viewport.convertToViewportPoint(leftEdge, bottomEdge)
      const [x2, y2] = viewport.convertToViewportPoint(rightEdge, topEdge)
      return {
        id: `${page.pageNumber}-${item.id}`, href: safePdfLink(item.url), dest: item.dest,
        style: {
          left: `${(left + Math.min(x1, x2)) / layout.width * 100}%`,
          top: `${Math.min(y1, y2) / layout.height * 100}%`,
          width: `${Math.abs(x2 - x1) / layout.width * 100}%`,
          height: `${Math.abs(y2 - y1) / layout.height * 100}%`,
        },
      }
    })
}
