import Stripe from 'stripe'
import { createCheckoutHandler,createWebhookHandler,validateSession } from '../../supabase/functions/_shared/issue-payment.mjs'
import { orderStore } from '../commerce/orders.mjs'

export const events=['checkout.session.completed','checkout.session.expired','checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed','charge.refunded','charge.dispute.created']

export function paymentReady(env,state){
  return state.price_id===env.ISSUE_02_PRICE && /^price_[A-Za-z0-9]+$/.test(state.price_id)
    && new RegExp('^rk_'+state.mode+'_[A-Za-z0-9]{16,}$').test(env.STRIPE_RESTRICTED_KEY)
    && /^whsec_[A-Za-z0-9]{16,}$/.test(env.STRIPE_WEBHOOK_SECRET)
}
export async function payment(request,env,state,member,webhook,dependencies){
  if(!paymentReady(env,state))return Response.json({error:'SALES_CLOSED'},{status:503})
  const stripe=dependencies.stripe??new Stripe(env.STRIPE_RESTRICTED_KEY,{apiVersion:'2026-09-30.endive',
    httpClient:Stripe.createFetchHttpClient(),telemetry:false,timeout:8000,maxNetworkRetries:1})
  const store=orderStore({DB:env.DB,NOW:dependencies.now},state.price_id)
  const sessionPrefix=state.mode==='test'?'cs_test_':'cs_live_'
  const bound=store.bindSession
  store.bindSession=async (id,sid)=>{
    if(!sid?.startsWith(sessionPrefix))throw Error('SESSION_MODE')
    return bound(id,sid)
  }
  const apply=store.apply
  store.apply=async input=>{
    const {order,session,event}=input
    if(!order.session_id?.startsWith(sessionPrefix)||!order.session_id||order.session_id!==session.id||
       order.price_id!==state.price_id||order.issue_id!=='issue-02'||order.amount_jpy!==1480||
       event.livemode!==(state.mode==='live'))throw Error('ORDER_MODE')
    validateSession(session,order,state.mode)
    const prior=await env.DB.prepare('SELECT mode,event_type FROM transfer_prior_events WHERE event_id=?').bind(event.id).first()
    if(prior){
      if(prior.mode!==state.mode||prior.event_type!==event.type)throw Error('HISTORY_CONFLICT')
      return
    }
    if(input.state==='paid'){
      const pi=session.payment_intent,charge=pi?.latest_charge
      if(pi?.status!=='succeeded'||pi.amount_received!==1480||pi.currency!=='jpy'||
         pi.livemode!==event.livemode||pi.metadata?.order_id!==order.id||pi.metadata?.issue_id!=='issue-02'||
         pi.metadata?.integration!=='dustline_issues'||charge?.payment_intent!==pi.id||
         charge?.paid!==true||charge.currency!=='jpy'||charge.amount!==1480||
         charge.livemode!==event.livemode||charge.disputed!==false||charge.refunded!==false||
         !Number.isSafeInteger(charge.amount_refunded)||charge.amount_refunded<0||charge.amount_refunded>=1480)
        throw Error('PAYMENT_NOT_VERIFIED')
    }
    await apply(input)
  }
  const runtime={stripe,store,auth:async()=>member,
    config:{mode:state.mode,enabled:state.phase==='active'&&env.SALES_ENABLED==='1'&&dependencies.bookReady===true,siteUrl:env.MEMBER_ORIGIN,
      origins:[env.MEMBER_ORIGIN],stripeKey:env.STRIPE_RESTRICTED_KEY,supabaseUrl:'https://d1.invalid'},
    async verify(body,signature){
      const ts=Number(signature.match(/(?:^|,)t=(\d+)(?:,|$)/)?.[1])
      if(!Number.isSafeInteger(ts)||Math.abs(Date.now()/1000-ts)>300)throw Error('STAMP')
      const event=await Stripe.webhooks.constructEventAsync(body,signature,env.STRIPE_WEBHOOK_SECRET,300,Stripe.createSubtleCryptoProvider())
      if(event.object!=='event'||!/^evt_[A-Za-z0-9]+$/.test(event.id)||event.account!=null||
        event.data?.object?.livemode!==event.livemode)throw Error('INVALID_EVENT')
      return event
    }}
  if(webhook)return createWebhookHandler(runtime)(request)
  const headers=new Headers(request.headers)
  headers.delete('authorization')
  if(member)headers.set('authorization','Bearer session')
  return createCheckoutHandler(runtime)(new Request(request,{headers}))
}
