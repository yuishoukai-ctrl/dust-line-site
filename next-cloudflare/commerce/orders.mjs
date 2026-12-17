import { PaymentError, stripeId } from '../../supabase/functions/_shared/issue-payment.mjs'

export const release = Date.parse('2026-12-25T00:00:00+09:00')
export const clock = env => typeof env.NOW === 'function' ? env.NOW() : Date.now()
const offlinePrice = 'price_offline_issue02'
const amount = 1480

// Grants imported independently of Stripe survive a Stripe refund. A paid order
// is its own access record, so payment status and access cannot drift apart.
const owned = `EXISTS (
  SELECT 1 FROM commerce_orders WHERE member_id=?1 AND issue_id=?2 AND status='paid'
  UNION ALL
  SELECT 1 FROM commerce_entitlements WHERE member_id=?1 AND issue_id=?2
    AND status='active' AND (expires_at IS NULL OR expires_at>?3)
)`

export async function hasIssueAccess(env, memberId, issueId) {
  if (typeof memberId !== 'string' || !memberId.trim()) return false
  if (issueId === 'issue-01') return true
  const now = clock(env)
  if (issueId !== 'issue-02' || !(now >= release)) return false
  const row = await env.DB.prepare('SELECT ' + owned + ' AS access').bind(memberId, issueId, now).first()
  return row?.access === 1
}

export function orderStore(env, priceId = offlinePrice) {
  const db = env.DB
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args)
  return {
    async prepare(memberId, issueId) {
      const now = clock(env)
      if (issueId !== 'issue-02' || !(now >= release)) throw new PaymentError('SALES_CLOSED', 409)
      const args = [memberId, issueId, now]
      // One D1 transaction. Open and processing sessions expire only by webhook.
      const [, , current, access] = await db.batch([
        stmt(`UPDATE commerce_orders SET status='expired',updated_at=?3
          WHERE member_id=?1 AND issue_id=?2 AND status='creating' AND expires_at<=?3`, ...args),
        stmt(`INSERT INTO commerce_orders(member_id,issue_id,created_at,updated_at,id,price_id,amount_jpy,expires_at,status)
          SELECT ?1,?2,?3,?3,?4,?5,?6,?3+3600000,'creating'
          WHERE NOT ${owned}
            AND (SELECT count(*) FROM commerce_orders WHERE member_id=?1 AND created_at>?3-900000)<5
          ON CONFLICT(member_id,issue_id) WHERE status IN ('creating','open','processing') DO NOTHING`,
          ...args, crypto.randomUUID(), priceId, amount),
        stmt(`SELECT * FROM commerce_orders WHERE member_id=?1 AND issue_id=?2
          AND status IN ('creating','open','processing')`, memberId, issueId),
        stmt('SELECT ' + owned + ' AS access', ...args),
      ])
      if (access.results[0].access) return { status: 'already_owned' }
      const order = current.results[0]
      if (!order) throw new PaymentError('RATE_LIMIT', 429)
      if (order.price_id !== priceId || order.amount_jpy !== amount) throw new PaymentError('PRICE_CHANGED', 409)
      return order
    },
    ownOrder: (id, memberId) => stmt(`SELECT id,issue_id,status FROM commerce_orders
        WHERE id=? AND member_id=?`, id, memberId).first(),
    order: id => stmt('SELECT * FROM commerce_orders WHERE id=?', id).first(),
    async bindSession(id, sessionId) {
      if (!sessionId) throw new Error('Session missing')
      const row = await stmt(`UPDATE commerce_orders SET session_id=?2,status='open',updated_at=?3
        WHERE id=?1 AND ((session_id IS NULL AND status='creating') OR (session_id=?2 AND status='open'))
        RETURNING id`, id, sessionId, clock(env)).first()
      if (!row) throw new Error('Session binding failed')
    },
    async apply({ event, order, session, state }) {
      const now = clock(env)
      const intent = stripeId(session.payment_intent) ?? null
      if (!(now >= release) || !(order.created_at >= release) || !event.id || !session.id ||
        session.id !== order.session_id || (state === 'paid' && (!intent || session.status !== 'complete'))) {
        throw new Error('Order not ready')
      }
      const args = [order.id, session.id, intent, event.id]
      const binding = `id=?1 AND session_id=?2 AND (payment_intent_id IS NULL OR payment_intent_id=?3)`
      // Recording the unique event and changing the matching order are atomic.
      // Never restore a terminal refund, dispute, expiry or failure on a late event.
      const [, , recorded] = await db.batch([
        stmt(`UPDATE commerce_orders SET status=?5, payment_intent_id=coalesce(?3,payment_intent_id), updated_at=?6
          WHERE ${binding} AND NOT EXISTS(SELECT 1 FROM commerce_webhook_events WHERE event_id=?4)
            AND (status IN ('open','processing') OR (status='paid' AND ?5 IN ('refunded','disputed')))`,
          ...args, state, now),
        stmt(`INSERT INTO commerce_webhook_events(event_id,order_id,event_type,processed_at)
          SELECT ?4,id,?5,?6 FROM commerce_orders WHERE ${binding}
          ON CONFLICT(event_id) DO NOTHING`, ...args, event.type, now),
        stmt(`SELECT order_id FROM commerce_webhook_events WHERE event_id=? AND order_id=? AND event_type=?`,
          event.id, order.id, event.type),
      ])
      if (!recorded.results.length) throw new Error('Event binding failed')
    },
  }
}
