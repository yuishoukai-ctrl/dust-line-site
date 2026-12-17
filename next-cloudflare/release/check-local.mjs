import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {isolated} from '../transfer/isolated-d1.mjs'
import {fixture as p,definitions,config,editions,verifyBooks,verifyFrozen} from './target.mjs'
import {release} from '../commerce/orders.mjs'
import {events} from '../cutover/payments.mjs'
const dir='qa/release-13'
const read=f=>readFile(join(dir,f),'utf8')
const target=await isolated({mode:'live',catalog:{price:p.price}},async db=>{
  await assert.rejects(verifyFrozen(db),/WRONG_TARGET_OR_ACTIVE/)
  await db.prepare('UPDATE cutover_state SET binding_id=?').bind(p.binding).run()
  const state=await verifyFrozen(db)
  await db.prepare("UPDATE cutover_state SET phase='active'").run()
  await assert.rejects(verifyFrozen(db),/WRONG_TARGET_OR_ACTIVE/)
  return state
})
const hash=data=>createHash('sha256').update(data).digest('hex')
const buf=Buffer.from('book')
const obj={size:4,etag:'f'.repeat(32),body:[buf]}
const expected=[['fixture',4,hash(buf)]]
const bucket={get:async()=>obj,head:async()=>obj}
assert.equal((await verifyBooks(bucket,expected))[0].etag,obj.etag)
await assert.rejects(verifyBooks({...bucket,get:async()=>({...obj,body:[Buffer.from('boom')]})},expected),/BOOK_HASH/)
await assert.rejects(verifyBooks({...bucket,head:async()=>({...obj,etag:'changed'})},expected),/OBJECT_CHANGED/)
const base=JSON.parse(await readFile('wrangler.json','utf8'))
await assert.rejects(async()=>config(base,[]),/NO_VERIFIED_EDITIONS/)
assert.equal(release,Date.parse('2026-12-24T15:00:00Z'))
const cfg=config(base,editions.map(([key,bytes,sha])=>({key,bytes,sha,etag:obj.etag})))
assert.equal(cfg.vars.ISSUE_02_PRICE,p.price)
assert.deepEqual(cfg.assets.run_worker_first,['/api/*'])
assert.equal(cfg.d1_databases[0].database_id,p.db)
assert.equal(cfg.secrets.required.length,4)
const files=await readdir(join(dir,'site'),{recursive:true})
let turnstile=false,api=false,auth=false,ga=false
for (const f of files) {
  assert.doesNotMatch(f,/\.(?:pdf|sql|b64|map|pem|toml)$|(^|[\\/])\.env(?:\.|$)/i)
  if(!/\.(?:js|html)$/.test(f))continue
  const s=await read('site/'+f)
  if(/https:\/\/[^\s"'<>]*\.supabase\.co|(?:[rs]k_(?:live|test)_|whsec_)[a-zA-Z0-9]{12,}/i.test(s))throw Error('LEGACY_ENDPOINT_OR_CREDENTIAL')
  turnstile||=s.includes(p.siteKey)
  api||=s.includes('/api/commerce/parts-reservation')
  auth||=s.includes('これまでのパスワードは不要')
  ga||=/G-[A-Z0-9]{8,14}\b/.test(s)
}
const privacy=await read('site/privacy/index.html')
assert.ok(privacy.includes('部品の仮予約情報はCloudflare')&&privacy.includes('メールリンクによる認証')&&!privacy.includes('部品の仮予約情報はSupabase'))
assert.ok(turnstile&&api&&auth)
const sql=definitions(await read('init.sql')).join('|')
const checksum=[...sql].reduce((x,c)=>Math.imul(x^c.charCodeAt(0),16777619)>>>0,2166136261)
const dashboardMatch=sql.length===5773&&checksum===573068581
const report={scope:'local release checks only',target,dashboardMatch,ddlSha256:hash(sql),turnstile,api,auth,ga,
  html:files.filter(f=>f.endsWith('.html')).length,workerSha256:hash(await read('candidate.mjs')),events,
  privacy:true,legacyEndpoint:false,bookChangedRejected:true,release:new Date(release).toISOString()}
assert.equal(dashboardMatch,true)
// Always break production identity, disable APIs, and remove real bindings for local dry runs.
cfg.name='dustline-disabled-package'
delete cfg.account_id
cfg.d1_databases=[{binding:'DB',database_name:'dustline-offline'}]
cfg.r2_buckets=[{binding:'MAGAZINES',bucket_name:'dustline-offline'}]
cfg.vars={MEMBER_API:'off',SALES_ENABLED:'0',PARTS_ENABLED:'0',STRIPE_MODE:'test',MEMBER_ORIGIN:'https://preview.test'}
await writeFile(join(dir,'wrangler.offline.json'),JSON.stringify(cfg,null,2)+'\n')
await writeFile(join(process.env.DUSTLINE_TEST_OUTPUT,'release-check.json'),JSON.stringify(report,null,2)+'\n')
console.log('LOCAL_RELEASE_CHECKS_OK',report.html,ga)
