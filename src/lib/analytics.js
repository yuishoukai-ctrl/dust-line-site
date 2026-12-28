const ANALYTICS_CONSENT_KEY = 'dustline_analytics_consent'
const ANALYTICS_CONSENT_EVENT = 'dustline:analytics-consent'

const checkoutKey = 'dustline_issue02_analytics'
const confirmedEvent = 'issue02_purchase_confirmed'

const allowedEvents = new Set([
  'signup_cta_click',
  'signup_view',
  'signup_submit',
  'signup_code_sent',
  'signup_verify_success',
  'library_guest_view',
  'paint_quote_sent',
  'stockist_inquiry_sent',
  'print_inquiry_sent',
  'ad_inquiry_sent',
  'issue02_checkout_start',
  'amazon_product_click',
])

const measurementId = (import.meta.env.VITE_GA4_MEASUREMENT_ID || '').trim()
const hasValidMeasurementId = /^G-[A-Z0-9]+$/.test(measurementId)
let analyticsLoaded = false
let publicPath = null
let viewedPath = null

// Use only the public route resolved by the site. Do not forward query strings,
// fragments, form values, checkout returns or private reader URLs to GA4.
function pageContext() {
  let page_referrer = ''
  try {
    const url = new URL(document.referrer)
    if (/^https?:$/.test(url.protocol)) page_referrer = url.origin + '/'
  } catch { /* No referring page. */ }
  return {
    page_location: 'https://dustline.jp' + (publicPath || '/'),
    page_referrer,
    page_title: publicPath ? document.title : 'DUST LINE',
  }
}

// Retain the existing consented signup funnel and library guest events without
// measuring any account or reader page views.
function isFunnelEvent(eventName) {
  const path = window.location?.pathname
  return (eventName === confirmedEvent && path === '/library/' && !window.location.search && !window.location.hash)
    || (path === '/account/signup/' && eventName.startsWith('signup_'))
    || (path === '/library/' && ['library_guest_view', 'signup_cta_click'].includes(eventName))
}

function excludedLocation(eventName = '') {
  const location = window.location
  if (!location) return false
  return (!isFunnelEvent(eventName) && /^\/(?:account|library|issues|api|auth)(?:\/|$)/i.test(location.pathname))
    || /(?:[?&#]|^)(?:order_id|checkout|token|access_token|refresh_token|token_hash|code|email|password|session_id)=/i.test((location.search || '') + (location.hash || ''))
}

const readConsent = () => {
  if (typeof window === 'undefined') return null
  try {
    const value = window.localStorage.getItem(ANALYTICS_CONSENT_KEY)
    return value === 'granted' || value === 'denied' ? value : null
  } catch {
    return null
  }
}

const writeConsent = (value) => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, value)
  } catch {
    // Storage may be unavailable in private browsing. Keep analytics disabled.
  }
  try {
    window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_EVENT, { detail: value }))
  } catch {
    // Analytics consent notifications must not interrupt the page.
  }
}

const loadAnalytics = (eventName = '') => {
  try {
    if (!hasValidMeasurementId || readConsent() !== 'granted' || analyticsLoaded || typeof document === 'undefined') return false
    if (excludedLocation(eventName) || (!publicPath && !isFunnelEvent(eventName))) return false

    window.dataLayer = window.dataLayer || []
    window.gtag = window.gtag || function gtag() {
      window.dataLayer.push(arguments)
    }
    window.gtag('js', new Date())
    window.gtag('config', measurementId, {
      ...pageContext(),
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    })

    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
    script.dataset.dustlineAnalytics = 'true'
    document.head.appendChild(script)
    analyticsLoaded = true
    return true
  } catch {
    // Tracking is optional and must not interrupt authentication or navigation.
    return false
  }
}

export const analyticsIsConfigured = hasValidMeasurementId
export const getAnalyticsConsent = readConsent
export const analyticsConsentEvent = ANALYTICS_CONSENT_EVENT

export const setAnalyticsConsent = (value) => {
  const normalized = value === 'granted' ? 'granted' : 'denied'
  writeConsent(normalized)
  if (normalized === 'denied') clearCheckout()
  if (hasValidMeasurementId && typeof window !== 'undefined') {
    window['ga-disable-' + measurementId] = normalized !== 'granted'
  }
  if (normalized === 'granted') initializeAnalytics(publicPath)
}

// The same-tab match is local only. Never start GA on Stripe return URLs.
// A server-verified payment is counted once on the next public or library visit.
function clearCheckout() {
  try { window.sessionStorage.removeItem(checkoutKey) } catch { /* Storage is optional. */ }
}

export function recordIssueCheckout(orderId) {
  if (!trackAnalyticsEvent('issue02_checkout_start')) return
  try {
    if (typeof orderId !== 'string' || !orderId) return
    window.sessionStorage.setItem(checkoutKey, JSON.stringify({ orderId, expires: Date.now() + 3600000 }))
  } catch { /* Storage is optional. */ }
}

export function confirmIssueCheckout(result) {
  try {
    if (readConsent() !== 'granted') return clearCheckout()
    if (result?.issue_id !== 'issue-02' || result.status !== 'paid' || !result.order_id) return
    const marker = JSON.parse(window.sessionStorage.getItem(checkoutKey))
    if (marker?.orderId !== result.order_id || !(marker.expires > Date.now())) return
    window.sessionStorage.setItem(checkoutKey, JSON.stringify({ paid: true, expires: Date.now() + 1800000 }))
  } catch { /* No tracking failure may affect a purchase. */ }
}

function reportConfirmedCheckout() {
  try {
    if (readConsent() !== 'granted') return clearCheckout()
    const marker = JSON.parse(window.sessionStorage.getItem(checkoutKey))
    if (!marker || !(marker.expires > Date.now())) return clearCheckout()
    if (!marker.paid || excludedLocation(confirmedEvent) || (!publicPath && !isFunnelEvent(confirmedEvent))) return
    if (!analyticsLoaded && !loadAnalytics(confirmedEvent)) return
    window.sessionStorage.removeItem(checkoutKey)
    window.gtag('event', confirmedEvent, { page_location: 'https://dustline.jp/magazine/issue-02/', page_title: 'DUST LINE ISSUE 02' })
  } catch { /* Storage and analytics are optional. */ }
}

export const initializeAnalytics = (path = null) => {
  try {
    publicPath = path && /^\/(?:[a-z0-9-]+\/)*$/.test(path) ? path : null
    if (excludedLocation()) {
      publicPath = null
      if (isFunnelEvent(confirmedEvent)) reportConfirmedCheckout()
      return false
    }
    if (!publicPath || readConsent() !== 'granted') return false
    if (!analyticsLoaded && !loadAnalytics()) return false
    if (viewedPath === publicPath) return false
    window.gtag('event', 'page_view', pageContext())
    viewedPath = publicPath
    reportConfirmedCheckout()
    return true
  } catch {
    return false
  }
}

export const trackAnalyticsEvent = (eventName, productSlug) => {
  try {
    if (!allowedEvents.has(eventName) || excludedLocation(eventName) || readConsent() !== 'granted') return false
    if (!publicPath && !isFunnelEvent(eventName)) return false
    if (!analyticsLoaded && !loadAnalytics(eventName)) return false
    if (typeof window.gtag !== 'function') return false
    if (eventName === 'amazon_product_click') {
      if (!/^[a-z0-9-]{1,72}$/.test(productSlug || '')) return false
      window.gtag('event', eventName, { product_slug: productSlug })
    } else {
      window.gtag('event', eventName)
    }
    return true
  } catch {
    // Tracking is optional and must not interrupt authentication or navigation.
    return false
  }
}
