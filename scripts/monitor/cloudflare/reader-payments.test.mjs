import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { editions, verifyPDF, verifyFullPDF, verifyPayments, verifyAccess, readerAndPaymentChecks } from './reader-payments.mjs'
import { editions as releases } from '../../../next-cloudflare/release/target.mjs'
import { report } from './notify.mjs'
import { verifiedConfig } from './deploy.mjs'

function fixture(t) {
  const db = new DatabaseSync(':memory:')
  t.after(()=>db.close())
  for(const file of ['members/schema.sql','commerce/schema.sql']) {
    db.exec(readFileSync(new URL('../../../next-cloudflare/'+file,import.meta.url),'utf8'))
  }
  db.exec("CREATE TABLE cutover_state(id INTEGER,mode TEXT,phase TEXT); INSERT INTO cutover_state VALUES(1,'live','active'); CREATE TABLE transfer_prior_orders(id TEXT PRIMARY KEY,status TEXT)")
  const adapter = {prepare(sql) {
    assert.match(sql,/^SELECT /)
    assert.doesNotMatch(sql,/;|\b(INSERT|REPLACE|UPDATE|DELETE|DROP|ALTER|PRAGMA)\b/i)
    const stmt = db.prepare(sql)
    return {bind(...values) {
      const args = Object.fromEntries(values.map((v,i)=>['?'+(i+1),v]))
      return {first:async()=>stmt.get(args)}
    },all:async()=>({success:true,results:stmt.all()})}
  }}
  return {db,adapter}
}
const now = Date.parse('2026-12-28T06:00:00Z')
const seed = "INSERT INTO member_accounts(id,email,email_confirmed_at) VALUES('a','a@example.invalid','confirmed'); " +
  "INSERT INTO commerce_orders VALUES('order-1','a','issue-02','price_demo',1480,'cs_live_demo','pi_demo','paid',1,2,3);"
test('real commerce schema, linked payment and actual reader decision are read-only',async t=>{
  const {db,adapter}=fixture(t)
  await verifyAccess(adapter,now)
  await verifyPayments(adapter,now)
  db.exec(seed)
  await assert.rejects(verifyPayments(adapter,now),/決済通知/)
  db.exec("INSERT INTO commerce_webhook_events VALUES('evt_1','order-1','checkout.session.completed',3); PRAGMA query_only=ON")
  await verifyPayments(adapter,now)
  await verifyAccess(adapter,now)
  assert.equal(db.prepare('SELECT count(*) AS n FROM commerce_orders').get().n,1)
})
test('legacy payments and ordinary checkout cancellations do not cause a false alert',async t=>{
  const {db,adapter}=fixture(t)
  db.exec(seed+"INSERT INTO transfer_prior_orders VALUES('order-1','paid')")
  await verifyPayments(adapter,now)
  db.exec("DELETE FROM transfer_prior_orders;UPDATE commerce_orders SET status='open',expires_at="+(now-120000))
  await verifyPayments(adapter,now)
  await assert.rejects(verifyPayments(adapter,now+3600000),/有効期限/)
  db.exec("UPDATE commerce_orders SET status='expired'")
  await verifyPayments(adapter,now+3600000)
})
test('a paid but inaccessible issue triggers an alert without the member id',async()=>{
  const db={prepare(sql) {return {all:async()=>({success:true,results:[{member_id:'private-account'}]}),
    bind:()=>({first:async()=>({access:0})})}}}
  await assert.rejects(verifyAccess(db,now),e=>e.message.includes('支払済み')&&!e.message.includes('private-account'))
})
test('stalled checkout creation and a closed site are detected',async t=>{
  const {db,adapter}=fixture(t)
  for(let i=0;i<3;i++) db.prepare("INSERT INTO commerce_orders VALUES(?,?,'issue-02','price_demo',1480,NULL,NULL,'creating',?,1,1)").run('o'+i,'m'+i,now-1200000)
  await assert.rejects(verifyPayments(adapter,now),/滞っています/)
  db.exec("UPDATE cutover_state SET phase='frozen'")
  await assert.rejects(verifyPayments(adapter,now),/無効/)
})

function pdf({broken,etag,stream}={}) {
  const bytes = new Uint8Array(8192)
  bytes.fill(32)
  const write = (pos,data)=>bytes.set(new TextEncoder().encode(data),pos)
  write(0,broken==='header'?'corrupt':'%PDF-1.7')
  if(broken!=='xref') write(512,stream?'12 0 obj\n<< /Type/XRef >>':'xref\n0 54')
  if(broken!=='tail')write(8100,'startxref\n512\n%%EOF')
  const calls=[]
  const bucket={get:async (key,{range})=>{
    calls.push(range)
    const slice=bytes.slice(range.offset,range.offset+range.length)
    return {etag:etag||'ok',size:bytes.length,range,body:{cancel:async()=>{}},arrayBuffer:async()=>slice.buffer}
  }}
  return {bucket,calls,edition:{...editions[0],size:bytes.length,etag:'ok'}}
}
test('read header, trailer and both types of xref in bounded ranges',async()=>{
  for(const stream of [true,false]) {
    const {bucket,edition,calls}=pdf({stream})
    await verifyPDF(bucket,edition)
    assert.equal(calls.reduce((sum,c)=>sum+c.length,0),3168)
  }
})
test('wrong edition, missing file, corrupt header, trailer or index triggers alert',async()=>{
  for(const options of [{etag:'wrong'},{broken:'header'},{broken:'tail'},{broken:'xref'}]){
    const {bucket,edition}=pdf(options)
    await assert.rejects(verifyPDF(bucket,edition))
  }
  await assert.rejects(verifyPDF({get:async()=>null},editions[0]))
})
test('the complete source must match the pinned edition, including interior bytes',async()=>{
  assert.deepEqual(editions.map(ed=>[ed.key,ed.size,ed.sha256]),releases)
  function makeStream() {
    const checksum = createHash('sha256')
    const {promise,resolve} = Promise.withResolvers()
    const stream = new WritableStream({write(chunk){checksum.update(chunk)},close(){resolve(checksum.digest())}})
    stream.digest=promise
    return stream
  }
  let bytes = 'complete'
  const doc={etag:'ok',size:8,sha256:createHash('sha256').update(bytes).digest('hex')}
  const bucket={get:async()=>({body:new Response(bytes).body,etag:'ok',size:8})}
  await verifyFullPDF(bucket,doc,makeStream)
  bytes='comXlete'
  await assert.rejects(verifyFullPDF(bucket,doc,makeStream),/確定版/)
})
test('no auth, cookies, checkout instruction or payment credentials on external checks',async()=>{
  const checks=readerAndPaymentChecks({},async (url,opts)=>{
    assert.equal(opts.redirect,'manual')
    assert.ok(!new Headers(opts.headers).has('authorization') && !new Headers(opts.headers).has('cookie'))
    if(url==='https://status.stripe.com/current') {
      assert.equal(opts.body,undefined)
      return Response.json({statuses:{api:'up',checkout:'up',webhooks:'up'}})
    }
    assert.equal(new URL(url).origin,'https://dustline.jp')
    if(opts.method==='POST'){
      assert.ok(url.endsWith('/api/commerce/issue-checkout'))
      assert.equal(opts.body,'{}')
      return Response.json({error:'AUTH_REQUIRED'},{status:401})
    }
    return Response.json({ok:false},{status:401,headers:{'cache-control':'private, no-store'}})
  })
  for (const [,run] of checks.slice(2,7)) await run()
  for (const [,run] of readerAndPaymentChecks({},async()=>Response.json({})).slice(2,7)) await assert.rejects(run())
})
test('upgrade sends just one normal notice and preserves pending incidents',async()=>{
  let state={time:1,incident:'',sent:1}
  const storage={get:async()=>state,put:async(_,v)=>{state=v}}
  const mail={send:async m=>assert.match(m.subject,/PDF閲覧・決済/)}
  assert.equal(await report(storage,mail,{time:2,verifiedDay:'2026-12-28',errors:[]}),'ready')
  assert.equal(await report(storage,mail,{time:3,errors:[]}),'quiet')
  assert.equal(state.verifiedDay,'2026-12-28')
  state={time:4,incident:'決済反映',sent:4}
  assert.equal(await report(storage,mail,{time:5,errors:[{name:'決済反映'}]}),'quiet')
})
test('never deploy with unverified bindings or the website as target',()=>{
  const config=JSON.parse(readFileSync(new URL('./wrangler.json',import.meta.url)))
  const v={resources:{bindings:[]}}
  assert.throws(()=>verifiedConfig(config,'demo',v),/WRONG_PRODUCTION/)
  assert.throws(()=>verifiedConfig({...config,name:'dust-line-site'},'demo',v),/WRONG_MONITOR/)
})
