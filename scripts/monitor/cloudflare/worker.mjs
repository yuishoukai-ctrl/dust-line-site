import { DurableObject } from 'cloudflare:workers'
import { probe } from './checks.mjs'
import { report } from './notify.mjs'
import { readerAndPaymentChecks } from './reader-payments.mjs'
import { publicationChecks } from './publication.mjs'

export class AlertState extends DurableObject {
  async needsFullRead(day) {
    return (await this.ctx.storage.get('latest'))?.verifiedDay !== day
  }

  record(result) {
    return this.ctx.blockConcurrencyWhile(() => report(this.ctx.storage, this.env.ALERTS, result))
  }
}

// Scheduled only. Never pass a binding, request, DB row or PDF bytes to alert storage.
export default {
  async scheduled(event, env) {
    const state = env.STATE.get(env.STATE.idFromName('dustline.jp'))
    const day = new Date(event.scheduledTime + 9 * 3600000).toISOString().slice(0,10)
    const full = await state.needsFullRead(day)
    const result = await probe(fetch, undefined, [
      ...readerAndPaymentChecks(env, fetch, Date.now, full),
      ...publicationChecks(env, fetch),
    ])
    if (full && !result.errors.some(e => e.name.endsWith('PDF全体'))) result.verifiedDay = day
    const notification = await state.record({ ...result, time: event.scheduledTime })
    console.log(JSON.stringify({ event: 'dustline-health', time: event.scheduledTime,
      cron: event.cron, ...result, notification }))
    if (result.errors.length) throw new Error('DUST LINE health check failed')
  },
}
