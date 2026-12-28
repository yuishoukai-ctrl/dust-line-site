(() => {
  const normalizedPath = (pathname) => {
    if (pathname === '/') return '/'
    return `${pathname.replace(/\/+$/, '')}/`
  }

  const legacyToFixed = {
    '?page=company': '/company/',
    '?page=goods': '/goods/',
    '?page=advertise': '/advertise/',
    '?page=stockists': '/stockists/',
    '?page=print-guide': '/magazine/print/',
    '?page=f450-guide': '/parts/f450gs/',
    '?page=finish-gallery': '/paint/examples/',
    '?page=privacy': '/privacy/',
    '?page=commercial-disclosure': '/commercial-disclosure/',
    '?page=refund-policy': '/refund-policy/',
    '?page=digital-delivery': '/digital-delivery/',
    '?page=issue-02-product': '/magazine/issue-02/',
    '?page=parts': '/parts/',
    '?page=djebel250-frame-guard': '/parts/guard-factory/djebel250-frame-guard/',
    '?page=djebel250-rear-master-cylinder-guard': '/parts/guard-factory/djebel250-rear-master-cylinder-guard/',
    '?page=djebel250-under-guard': '/parts/guard-factory/djebel250-under-guard/',
    '?page=f450gs-indicator-guard': '/parts/guard-factory/f450gs-indicator-guard/',
    '?page=f450gs-rear-master-cylinder-guard': '/parts/guard-factory/f450gs-rear-master-cylinder-guard/',
    '?page=f450gs-brake-hose-guard': '/parts/guard-factory/f450gs-brake-hose-guard/',
    '?page=f450gs-radiator-guard': '/parts/guard-factory/f450gs-radiator-guard/',
    '?page=paint': '/paint/',
    '?article=hokkaido-1190': '/articles/hokkaido-1190/',
    '?article=ktm-990-adv-s': '/articles/ktm-990-adv-s/',
    '?article=world-trip': '/articles/world-trip/',
    '?article=machine-file-001': '/articles/machine-file-001/',
  }

  const fixedPath = normalizedPath(window.location.pathname)
  const fixedRouteTitles = new Set([
    '/company/',
    '/goods/',
    '/advertise/',
    '/stockists/',
    '/magazine/print/',
    '/parts/f450gs/',
    '/paint/examples/',
    '/privacy/',
    '/commercial-disclosure/',
    '/refund-policy/',
    '/digital-delivery/',
    '/magazine/issue-02/',
    '/parts/',
    '/parts/guard-factory/djebel250-frame-guard/',
    '/parts/guard-factory/djebel250-rear-master-cylinder-guard/',
    '/parts/guard-factory/djebel250-under-guard/',
    '/parts/guard-factory/f450gs-indicator-guard/',
    '/parts/guard-factory/f450gs-rear-master-cylinder-guard/',
    '/parts/guard-factory/f450gs-brake-hose-guard/',
    '/parts/guard-factory/f450gs-radiator-guard/',
    '/paint/',
    '/offroad-bike-magazine/',
    '/account/signup/',
    '/account/login/',
    '/account/verify/',
    '/account/reset-password/',
    '/library/',
    '/issues/issue-01/',
    '/articles/hokkaido-1190/',
    '/articles/ktm-990-adv-s/',
    '/articles/world-trip/',
    '/articles/machine-file-001/',
    '/travel/',
    '/build/',
    '/garage/',
  ])
  const fixedTitle = fixedRouteTitles.has(fixedPath) ? document.title : null

  function rewriteInternalLinks() {
    if (fixedTitle && document.title !== fixedTitle) document.title = fixedTitle
    document.querySelectorAll('a[href]').forEach((link) => {
      try {
        const url = new URL(link.getAttribute('href'), window.location.origin)
        const fixed = url.origin === window.location.origin && url.pathname === '/'
          ? legacyToFixed[url.search]
          : null
        if (fixed) link.setAttribute('href', fixed)
      } catch {
        // Keep malformed or non-URL href values unchanged.
      }
    })
  }

  const startLinkObserver = () => {
    rewriteInternalLinks()
    const observer = new MutationObserver(rewriteInternalLinks)
    observer.observe(document.documentElement, { childList: true, subtree: true })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startLinkObserver, { once: true })
  } else {
    startLinkObserver()
  }
})()
