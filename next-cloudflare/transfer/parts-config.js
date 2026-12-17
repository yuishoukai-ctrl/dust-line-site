// Vite alias for the Cloudflare-only candidate, never the standard site.
const siteKey=import.meta.env.VITE_PARTS_RESERVATION_TURNSTILE_SITE_KEY
export const partsReservationConfig={enabled:!!siteKey,siteKey,endpoint:'/api/commerce/parts-reservation'}
