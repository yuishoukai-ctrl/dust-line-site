import { createReservationHandler, ReservationError } from '../../supabase/functions/_shared/parts-reservation.mjs'
import { clock } from './orders.mjs'

const encoder = new TextEncoder()
async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(text)))
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

async function receive(env, value) {
  const db = env.DB
  const { request_id, product, quantity, email_key, fingerprint, name, email, policy_version } = value
  const args = [request_id, product, quantity, email_key, clock(env)]
  const allowed = `NOT EXISTS(SELECT 1 FROM commerce_parts_receipts WHERE request_id=?1)
    AND EXISTS(SELECT 1 FROM commerce_parts_catalog WHERE product_slug=?2 AND enabled=1 AND max_quantity>=?3)
    AND (SELECT count(*) FROM commerce_parts_receipts WHERE email_key=?4 AND created_at>?5-900000)<5
    AND (SELECT count(*) FROM commerce_parts_receipts WHERE created_at>?5-900000)<250`
  // Replaying the same request never updates the original contact/quantity.
  // A fresh request ID for an existing guest gets an independent private receipt.
  const [, , receipts, catalog] = await db.batch([
    db.prepare(`INSERT INTO commerce_parts_reservations
        (id,product_slug,quantity,contact_name,contact_email,email_key,policy_version,consented_at)
      SELECT ?6,?2,?3,?7,?8,?4,?9,?5 WHERE ${allowed}
      ON CONFLICT(product_slug,email_key) WHERE status!='cancelled' DO NOTHING`)
      .bind(...args, crypto.randomUUID(), name, email, policy_version),
    db.prepare(`INSERT INTO commerce_parts_receipts(request_id,reservation_id,fingerprint,email_key,created_at)
      SELECT ?1,id,?6,?4,?5 FROM commerce_parts_reservations
      WHERE product_slug=?2 AND email_key=?4 AND status!='cancelled' AND ${allowed}`)
      .bind(...args, fingerprint),
    db.prepare('SELECT fingerprint FROM commerce_parts_receipts WHERE request_id=?').bind(request_id),
    db.prepare('SELECT enabled,max_quantity FROM commerce_parts_catalog WHERE product_slug=?').bind(product),
  ])
  const receipt = receipts.results[0]
  if (receipt) {
    if (receipt.fingerprint !== fingerprint) throw new ReservationError('RETRY_CONFLICT', 409)
    return { request_id }
  }
  const item = catalog.results[0]
  if (!item?.enabled) throw new ReservationError('CLOSED', 503)
  if (quantity > item.max_quantity) throw new ReservationError('INVALID_INPUT')
  throw new ReservationError('RATE_LIMIT', 429)
}

export function handleParts(request, env, origin, verifyChallenge = env.MOCK_TURNSTILE) {
  const secret = env.PARTS_RESERVATION_HASH_SECRET
  const enabled = typeof verifyChallenge === 'function' && typeof secret === 'string' && secret.length >= 32 && !!env.DB
  return createReservationHandler({
    config: { origins: [origin], enabled },
    verifyChallenge,
    hash: text => hmac(secret, text),
    store: { receive: value => receive(env, value) },
  })(request)
}
