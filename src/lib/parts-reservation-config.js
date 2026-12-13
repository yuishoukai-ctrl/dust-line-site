export function getPartsReservationConfig(env) {
  const url = env.VITE_SUPABASE_URL?.trim()
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim()
  const siteKey = env.VITE_PARTS_RESERVATION_TURNSTILE_SITE_KEY?.trim()
  return {
    enabled: env.VITE_PARTS_RESERVATIONS_ENABLED === 'true' && Boolean(url && anonKey && siteKey),
    endpoint: url ? `${url.replace(/\/$/, '')}/functions/v1/parts-reservation` : '',
    anonKey, siteKey,
  }
}

export const partsReservationConfig = getPartsReservationConfig({
  VITE_SUPABASE_URL: import.meta.env?.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env?.VITE_SUPABASE_ANON_KEY,
  VITE_PARTS_RESERVATION_TURNSTILE_SITE_KEY: import.meta.env?.VITE_PARTS_RESERVATION_TURNSTILE_SITE_KEY,
  VITE_PARTS_RESERVATIONS_ENABLED: import.meta.env?.VITE_PARTS_RESERVATIONS_ENABLED,
})
