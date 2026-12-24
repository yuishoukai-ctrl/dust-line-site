import legacy from '../../worker/contact.mjs'
import {readerRequest} from '../../worker/reader.mjs'
import {withIssueTitle} from './issue02-title.mjs'
import {contactSender} from '../../src/lib/contact.js'
import {getMember,handleMembers,memberPolicy} from '../members/index.mjs'
import {release,hasIssueAccess} from '../commerce/orders.mjs'
import {payment,paymentReady} from './payments.mjs'
import {settings} from './preferences.mjs'
import {handleParts} from '../commerce/parts.mjs'

const webhook='/api/commerce/stripe-issue-webhook'
const checkout='/api/commerce/issue-checkout'
const reply=(status,body={ok:false})=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const email=input=>{
  const value=typeof input==='string'?input.trim().toLowerCase():''
  return value.length<=254&&/^[a-z0-9._+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(value)?value:null
}
const catalog={id:'issue-02',issue_number:2,title:'DUST LINE 第2号',subtitle:'DUCATI DesertXでユーラシア大陸横断',
  price_jpy:1480,currency:'JPY',published_at:new Date(release).toISOString()}

// Pin each edition to the ETag recorded after checking the private object's SHA-256.
// A failed head check closes new sales but does not interrupt settlement or refunds.
function matchesIssue(env,key,obj){
  const tag=key==='issue-02/v49.pdf'?env.ISSUE_02_ETAG:key==='issue-01/v23.pdf'?env.ISSUE_01_ETAG:null
  const expectedSize=key==='issue-02/v49.pdf'?34327130:46496619
  return typeof tag==='string'&&tag.length>0&&obj?.etag===tag&&obj.size===expectedSize
}
async function bookReady(env){
  try{
    const key=env.R2_ISSUE_02_KEY
    return !!env.MEMBER_EMAIL&&!!env.MEMBER_RATE_LIMIT&&key==='issue-02/v49.pdf'&&
      matchesIssue(env,key,await env.MAGAZINES.head(key))
  }catch{return false}
}
function readerEnv(env){
  return {R2_ISSUE_01_KEY:env.R2_ISSUE_01_KEY,R2_ISSUE_02_KEY:env.R2_ISSUE_02_KEY,
    MAGAZINES:{async get(key){
      const obj=await env.MAGAZINES.get(key)
      if(matchesIssue(env,key,obj))return withIssueTitle(key,obj)
      await obj?.body?.cancel?.()
      return null
    }}}
}

// Clocks and fakes are injected by offline tests only. The deployed handler supplies neither.
export async function dispatch(req,env,deps={}){
  const url=new URL(req.url),p=url.pathname
  if(p==='/api/contact'||!p.startsWith('/api/'))return legacy.fetch(req,env)
  if(url.search||url.protocol!=='https:'||env.MEMBER_ORIGIN!==url.origin||
     !['live','test'].includes(env.STRIPE_MODE)||
     (env.STRIPE_MODE==='live')!==(url.origin==='https://dustline.jp'))return reply(404)
  if(!env.DB||!env.CUTOVER_ID||env.MEMBER_API!=='on')return reply(503)
  const origin=req.headers.get('origin')
  if(p!==webhook&&((origin!==null&&origin!==url.origin)||
    (req.method!=='GET'&&origin!==url.origin)||req.headers.get('sec-fetch-site')==='cross-site'))return reply(403)
  try{
    const state=await env.DB.prepare('SELECT * FROM cutover_state WHERE id=1').first()
    if(!state||state.binding_id!==env.CUTOVER_ID||state.mode!==env.STRIPE_MODE||
       !['pilot','active'].includes(state.phase))return reply(503)
    if(p===webhook){
      if(state.phase!=='active'||req.method!=='POST')return reply(503)
      const bytes=Number(req.headers.get('content-length'))
      if(!(bytes>0&&bytes<=262144))return reply(400)
      return await payment(req,env,state,null,true,deps)
    }
    const now=deps.now??Date.now
    const app={DB:env.DB,NOW:now,[memberPolicy]:{origin:url.origin,email,allowSignup:state.phase==='active'&&state.signup_enabled===1},
      MAILER:env.MEMBER_EMAIL?{send:({to,subject,text})=>env.MEMBER_EMAIL.send({from:{email:contactSender,name:'DUST LINE'},to,subject,text})}:null}
    if(p==='/api/catalog/issue-02'&&req.method==='GET'){
      return reply(200,{...catalog,status:now()>=release?'published':'upcoming',
        on_sale:now()>=release&&state.phase==='active'&&env.SALES_ENABLED==='1'&&paymentReady(env,state)&&await bookReady(env)})
    }
    if(req.method==='POST'&&['/api/members/request','/api/members/verify',checkout].includes(p)){
      const ip=req.headers.get('CF-Connecting-IP')
      if(!ip||!env.MEMBER_RATE_LIMIT)return reply(503)
      if(!(await env.MEMBER_RATE_LIMIT.limit({key:p+'|'+ip})).success)return reply(429,{error:'RATE_LIMIT'})
    }
    if(p==='/api/commerce/parts-reservation'){
      if(req.method!=='POST')return reply(405)
      if(state.phase!=='active'||env.PARTS_ENABLED!=='1'||!env.TURNSTILE_SECRET_KEY||
         !env.PARTS_RESERVATION_HASH_SECRET||!env.MEMBER_RATE_LIMIT)return reply(503)
      const ip=req.headers.get('CF-Connecting-IP')
      if(!ip)return reply(503)
      if(!(await env.MEMBER_RATE_LIMIT.limit({key:p+'|'+ip})).success)return reply(429,{error:'RATE_LIMIT'})
      const verify=async token=>{
        const result=await (deps.turnstileFetch??fetch)('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
          method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(8000),
          body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token})})
        if(!result.ok)throw Error('CHALLENGE_UNAVAILABLE')
        return result.json()
      }
      return await handleParts(req,env,url.origin,verify)
    }
    const op=p.match(/^\/api\/members\/(settings|preferences|withdraw)$/)?.[1]
    if(op){
      if(req.method!=='POST')return reply(405)
      if(state.phase!=='active'&&op!=='settings')return reply(503)
      return await settings(req,env,await getMember(req,app),op)
    }
    if(p.startsWith('/api/members/'))return await handleMembers(req,app)
    const member=await getMember(req,app)
    if(p===checkout){
      if(req.method!=='POST')return reply(405)
      if(Number(req.headers.get('Content-Length')??0)>2048)return reply(413)
      const enabled=member&&env.SALES_ENABLED==='1'&&state.phase==='active'&&await bookReady(env)
      return await payment(req,env,state,member,false,{...deps,bookReady:!!enabled})
    }
    const allowed=slug=>hasIssueAccess(app,member?.id,slug)
    if(p.startsWith('/api/reader/'))return await readerRequest(req,readerEnv(env),async (_r,_e,slug)=>!member?401:await allowed(slug)?200:403)
    if(p==='/api/library'&&req.method==='GET'){
      if(!member)return reply(401)
      return reply(200,{issues:await allowed('issue-02')?['issue-01','issue-02']:['issue-01']})
    }
    return reply(404)
  }catch{return reply(503)}
}
export default {fetch(req,env){return dispatch(req,env)}}
