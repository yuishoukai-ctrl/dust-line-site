import { useEffect, useRef, useState } from 'react'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { layoutPdfPages, pageLinks, pageRange, requestedPage } from './lib/pdf-viewer.js'
import { attachPdfPinch } from './lib/pdf-gestures.js'
import { renderBufferedPages } from './lib/pdf-canvas-buffer.js'

const pdfAssetRoot = '/pdfjs/6.3.289/'

// The viewer receives a signed Storage URL or a local PDF, never an auth token.
export default function PdfMagazineViewer({ source, title }) {
  const hostRef = useRef(null)
  const canvasRef = useRef(null)
  const surfaceRef = useRef(null)
  const pageRef = useRef(null)
  const pinchRef = useRef(null)
  const pendingFocusRef = useRef(null)
  const gestureStateRef = useRef({ zoom: 1, ready: false })
  const renderCycleRef = useRef(null)
  const [pdf, setPdf] = useState(null)
  const [count, setCount] = useState(0)
  const [pageNumber, setPageNumber] = useState(1)
  const [spread, setSpread] = useState(false)
  const [displayedRange, setDisplayedRange] = useState('')
  const [pageInput, setPageInput] = useState('1')
  const [zoom, setZoom] = useState(1)
  const [width, setWidth] = useState(0)
  const [heightLimit, setHeightLimit] = useState(Infinity)
  const [loading, setLoading] = useState(true)
  const [rendering, setRendering] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [pageError, setPageError] = useState('')
  const [links, setLinks] = useState([])
  const [attempt, setAttempt] = useState(0)
  const [first, last] = pageRange(pageNumber, count, spread)
  const rangeLabel = first === last ? String(first) : `${first}–${last}`
  gestureStateRef.current = { zoom, ready: Boolean(pdf && displayedRange && !loading && !rendering && !error && !pageError) }

  useEffect(() => {
    const pinch = attachPdfPinch({
      host: hostRef.current, surface: surfaceRef.current, page: pageRef.current,
      ready: () => gestureStateRef.current.ready,
      getZoom: () => gestureStateRef.current.zoom,
      commit: (value, anchor) => {
        pendingFocusRef.current = anchor
        setWidth(Math.max(1, hostRef.current.clientWidth - 24))
        setZoom(value)
      },
    })
    pinchRef.current = pinch
    return () => { pinch.destroy(); pinchRef.current = null }
  }, [])

  useEffect(() => {
    let active = true
    let task
    let timeout
    pinchRef.current?.cancel()
    pendingFocusRef.current = null
    setLoading(true)
    setPdf(null)
    setDisplayedRange('')
    setCount(0)
    setProgress(0)
    setError('')
    // A stalled request must not leave a permanently blank reading area.
    const watchForStall = () => {
      clearTimeout(timeout)
      timeout = setTimeout(() => {
        if (!active) return
        active = false
        task?.destroy().catch(() => {})
        setLoading(false)
        setError('誌面の読み込みに時間がかかっています。通信を確認し、「誌面を再読み込み」を押してください。')
      }, 90_000)
    }
    watchForStall()
    async function load() {
      try {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
        if (!active) return
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
        const input = source instanceof Blob ? { data: await source.arrayBuffer() } : { url: source }
        if (!active) return
        task = pdfjs.getDocument({
          ...input,
          // Once loaded, later page turns never request an expired signed URL.
          // Rasterize only the current page or spread.
          disableRange: true,
          isEvalSupported: false,
          cMapUrl: new URL(`${pdfAssetRoot}cmaps/`, window.location.origin).href,
          cMapPacked: true,
          standardFontDataUrl: new URL(`${pdfAssetRoot}standard_fonts/`, window.location.origin).href,
          wasmUrl: new URL(`${pdfAssetRoot}wasm/`, window.location.origin).href,
        })
        task.onProgress = ({ loaded, total }) => {
          if (!active) return
          watchForStall()
          if (total > 0) setProgress(Math.min(100, Math.round(100 * loaded / total)))
        }
        const document = await task.promise
        if (!active) return
        setPdf(document)
        setCount(document.numPages)
        setPageNumber((page) => Math.min(page, document.numPages))
        setLoading(false)
        clearTimeout(timeout)
      } catch {
        if (!active) return
        clearTimeout(timeout)
        setLoading(false)
        setError('このブラウザーで誌面を読み込めませんでした。「誌面を再読み込み」をお試しください。XやLINEから開いた場合は、メニューからSafariまたはChromeで開く方法もあります。')
      }
    }
    load()
    return () => {
      active = false
      clearTimeout(timeout)
      task?.destroy().catch(() => {})
    }
  }, [source])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const measure = () => {
      // A scrollbar appearing during the live preview must not cancel a pinch.
      if (pinchRef.current?.isActive()) return
      setWidth(Math.max(1, host.clientWidth - 24))
      const maxHeight = parseFloat(getComputedStyle(host).maxHeight)
      setHeightLimit(maxHeight > 24 ? maxHeight - 24 : Infinity)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  useEffect(() => {
    pinchRef.current?.cancel()
    pendingFocusRef.current = null
    hostRef.current.scrollLeft = 0
    hostRef.current.scrollTop = 0
    setPageInput(String(pageNumber))
  }, [pageNumber, spread])

  useEffect(() => {
    if (!pdf || !width) return undefined
    let active = true
    let task
    setRendering(true)
    setPageError('')
    setLinks([])
    async function render() {
      if (!active) return
      const pages = []
      try {
        for (let number = first; number <= last; number++) {
          pages.push(await pdf.getPage(number))
          if (!active) return
        }
        const layout = layoutPdfPages(pages, width, zoom, spread ? heightLimit : Infinity)
        const annotations = await renderBufferedPages({
          layout, visibleCanvas: canvasRef.current,
          deviceRatio: window.devicePixelRatio,
          isActive: () => active,
          onTask: (current) => { task = current },
          beforeCommit: () => pinchRef.current?.cancel(),
        })
        if (!active || annotations === null) return
        setLinks(layout.sheets.flatMap((sheet, i) => pageLinks(annotations[i], sheet, layout)))
        if (pendingFocusRef.current) {
          pinchRef.current?.focus(pendingFocusRef.current, layout.width, layout.height)
          pendingFocusRef.current = null
        }
        setDisplayedRange(rangeLabel)
        setRendering(false)
      } catch (failure) {
        if (!active || failure?.name === 'RenderingCancelledException') return
        if (import.meta.env.DEV) console.warn('PDF page rendering failed:', failure?.name, String(failure?.message).replace(/https?:\/\/\S+/g, '[URL]'))
        pinchRef.current?.cancel()
        pendingFocusRef.current = null
        setRendering(false)
        setPageError('このページを表示できませんでした。もう一度表示するか、PDFを直接開いてください。')
      } finally {
        for (const page of pages) page.cleanup()
      }
    }
    // A cancelled job must release its pages before a newer job uses the same PDF.js page proxies.
    renderCycleRef.current = Promise.resolve(renderCycleRef.current).then(render, render)
    return () => {
      active = false
      task?.cancel()
    }
  }, [pdf, first, last, rangeLabel, spread, width, heightLimit, zoom, attempt])

  const changeZoom = (event) => {
    pendingFocusRef.current = null
    pinchRef.current?.cancel()
    hostRef.current.scrollLeft = 0
    hostRef.current.scrollTop = 0
    setZoom(Number(event.target.value))
  }
  const zoomPresets = [1, 1.5, 2, 3]

  const goToPage = (event) => {
    event.preventDefault()
    const target = requestedPage(pageInput, count)
    if (target === null) { setPageInput(String(pageNumber)); return }
    setPageNumber(target)
  }
  const followDestination = async (destination) => {
    try {
      const dest = typeof destination === 'string' ? await pdf.getDestination(destination) : destination
      if (!dest?.length) return
      const index = Number.isInteger(dest[0]) ? dest[0] : await pdf.getPageIndex(dest[0])
      if (index >= 0 && index < count) setPageNumber(index + 1)
    } catch { setPageError('リンク先のページを開けませんでした。ページ番号から移動してください。') }
  }
  const pageControls = (position) => (
    <div className={`pdf-reader__toolbar${spread ? ' pdf-reader__toolbar--rtl' : ''}`} aria-label={`${position}ページ操作`}>
      <button type="button" disabled={!pdf || first <= 1 || loading} onClick={() => setPageNumber(Math.max(1, first - (spread ? 2 : 1)))}>{spread ? '前の見開き' : '前のページ'}</button>
      <span aria-live="polite">{rangeLabel} / {count || '—'}</span>
      <button type="button" disabled={!pdf || last >= count || loading} onClick={() => setPageNumber(last + 1)}>{spread ? '次の見開き' : '次のページ'}</button>
    </div>
  )
  return (
    <div className="pdf-reader">
      {pageControls('上部')}
      <div className="pdf-reader__settings">
        <div className="pdf-reader__modes" role="group" aria-label="誌面の表示形式">
          <button type="button" aria-pressed={!spread} onClick={() => setSpread(false)}>単ページ</button>
          <button type="button" aria-pressed={spread} onClick={() => setSpread(true)}>見開き</button>
        </div>
        <form onSubmit={goToPage}>
          <label>ページ <input aria-label="移動先のページ" inputMode="numeric" type="number" min="1" max={count || 1} value={pageInput} onChange={(event) => setPageInput(event.target.value)} disabled={!pdf} /></label>
          <button type="submit" disabled={!pdf}>移動</button>
        </form>
        <label>表示倍率 <select value={zoom} onChange={changeZoom} disabled={!pdf}>
          <option value="1">{spread ? '全体に合わせる' : '幅に合わせる'}</option>
          <option value="1.5">150%</option>
          <option value="2">200%</option>
          <option value="3">300%</option>
          {!zoomPresets.includes(zoom) && <option value={zoom}>{Math.round(zoom * 100)}%</option>}
        </select></label>
      </div>
      <p className="pdf-reader__gesture-help">2本指で拡大・縮小できます。拡大した誌面は指で動かせます。</p>
      <div ref={hostRef} className="pdf-reader__viewport" aria-busy={loading || rendering}>
        {loading && <p className="pdf-reader__status" role="status">誌面を読み込んでいます{progress ? `… ${progress}%` : '…'}<small>初回はデータの読み込みに時間がかかる場合があります。</small></p>}
        {error && <p className="pdf-reader__status member-message--error" role="alert">{error}</p>}
        {rendering && !loading && displayedRange !== rangeLabel && <p className="pdf-reader__render-status" role="status">{rangeLabel}ページを表示しています…</p>}
        <div ref={surfaceRef} className="pdf-reader__surface">
        <div ref={pageRef} className="pdf-reader__page" hidden={loading || !displayedRange || Boolean(error) || Boolean(pageError)}>
          <canvas ref={canvasRef} role="img" aria-label={`${title} ${displayedRange || rangeLabel}ページ`} />
          <div className="pdf-reader__links">
            {links.map((link) => link.href
              ? <a key={link.id} style={link.style} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={`誌面内のリンク：${link.href}`} />
              : <button type="button" key={link.id} style={link.style} aria-label="誌面内の参照ページへ" onClick={() => followDestination(link.dest)} />)}
          </div>
        </div>
        </div>
        {pageError && <div className="pdf-reader__status" role="alert"><p>{pageError}</p><button type="button" onClick={() => setAttempt((value) => value + 1)}>このページをもう一度表示</button></div>}
      </div>
      {pageControls('下部')}
    </div>
  )
}
