import { DurableObject } from 'cloudflare:workers'
import { probe } from './checks.mjs'
import { report } from './notify.mjs'

export class AlertState extends DurableObject {
  record(result) {
    return this.ctx.blockConcurrencyWhile(() => report(this.ctx.storage, this.env.ALERTS, result))
  }
}

// No HTTP handler, route, login secrets, or access to the membership database.
export default {
  async scheduled(event, env) {
    const result = await probe()
    const state = env.STATE.get(env.STATE.idFromName('dustline.jp'))
    const notification = await state.record({ ...result, time: event.scheduledTime })
    console.log(JSON.stringify({ event: 'dustline-health', time: event.scheduledTime,
      cron: event.cron, ...result, notification }))
    if (result.errors.length) throw new Error('DUST LINE health check failed')
  },
}
