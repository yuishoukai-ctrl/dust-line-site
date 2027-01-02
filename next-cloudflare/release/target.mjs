import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const must = (condition, reason) => { if (!condition) throw Error(reason) }
const same = assert.deepStrictEqual
const rows = async (db, sql) => (await db.prepare(sql).all()).results

// A local fixture only. Deployment must identify the already running D1 version.
export const fixture={
  account:'00000000000000000000000000000000',db:'00000000-0000-4000-8000-000000000001',
  name:'dustline-members-live',origin:'https://dustline.jp',worker:'dust-line-site',
  binding:'members-local-fixture',price:'price_offline_issue02',
  bucket:'dustline-magazines',siteKey:'0x4AAAAAAFVG1QcVkqXanaua',
}
export const editions=[
  ['issue-01/v23.pdf',46496619,'5b157076241d94280fcce1eca52ec330c9818300f950551dd769daf67032ff05'],
  ['issue-02/v49.pdf',34327130,'4f2d6201754bfdab5d675a8590a309af8b84bd6c625fce2b5ab5079df377e589']
]
export const required=['STRIPE_RESTRICTED_KEY','STRIPE_WEBHOOK_SECRET','TURNSTILE_SECRET_KEY','PARTS_RESERVATION_HASH_SECRET']
const norm=s=>s.replace(/IF NOT EXISTS |[;\s]/g,'')
export function definitions(sql){
  return sql.replace(/--.*/g,'').trim().split(/;\s*(?=CREATE |INSERT OR IGNORE)/)
    .filter(q=>q.startsWith('CREATE ')).map(norm).sort()
}
export async function verifyFrozen(db){
  const state=await db.prepare('SELECT * FROM cutover_state WHERE id=1').first()
  must(state?.binding_id===fixture.binding&&state.mode==='live'&&state.phase==='frozen'&&
    state.price_id===fixture.price&&state.signup_enabled===0,'WRONG_TARGET_OR_ACTIVE')
  const ddl=await rows(db,"SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")
  const compiled=definitions(await readFile('qa/release-13/init.sql','utf8'))
  must(compiled.length===30,'SCHEMA_INCOMPLETE')
  same(ddl.map(d=>norm(d.sql)).sort(),compiled,'SCHEMA_MISMATCH')
  same(await rows(db,'PRAGMA foreign_key_check'),[],'FK_CHECK')
  return {schema:compiled.length,frozen:true,signup:false}
}
export async function verifyBooks(bucket,expected=editions){
  const pins=[]
  for(const [key,bytes,sha] of expected){
    const object=await bucket.get(key)
    must(object?.size===bytes&&/^[0-9a-f]{32}(?:-[0-9]{1,6})?$/.test(object.etag),'BOOK_METADATA')
    const hash=createHash('sha256')
    let size=0
    for await (const chunk of object.body){size+=chunk.byteLength;hash.update(chunk)}
    must(size===bytes&&hash.digest('hex')===sha,'BOOK_HASH')
    const head=await bucket.head(key)
    must(head?.size===bytes&&head.etag===object.etag,'OBJECT_CHANGED')
    pins.push({key,bytes,sha,etag:head.etag})
  }
  return pins
}
export function config(base,pins,production=fixture){
  must(base.name===production.worker&&base.assets.binding==='ASSETS','SITE_MISMATCH')
  must(base.workers_dev===false&&base.preview_urls===false&&!base.routes&&!base.route&&!base.env,'UNEXPECTED_PUBLIC_ROUTE')
  must(pins.length===2&&editions.every(([key,bytes,sha],i)=>pins[i].key===key&&
    pins[i].bytes===bytes&&pins[i].sha===sha&&/^[a-f0-9]{32}(?:-[0-9]{1,6})?$/.test(pins[i].etag)),'NO_VERIFIED_EDITIONS')
  return {name:base.name,account_id:production.account,compatibility_date:base.compatibility_date,
    compatibility_flags:['nodejs_compat'],main:'./candidate.mjs',workers_dev:false,preview_urls:false,
    assets:{...base.assets,directory:'./site',run_worker_first:['/api/*']},
    d1_databases:[{binding:'DB',database_name:production.name,database_id:production.db}],
    r2_buckets:[{binding:'MAGAZINES',bucket_name:production.bucket}],
    send_email:[...base.send_email,{name:'MEMBER_EMAIL',allowed_sender_addresses:['contact-form@contact-mail.dustline.jp']}],
    ratelimits:[...base.ratelimits,{name:'MEMBER_RATE_LIMIT',namespace_id:'2026121701',simple:{limit:5,period:60}}],
    secrets:{required},vars:{MEMBER_ORIGIN:production.origin,CUTOVER_ID:production.binding,
      STRIPE_MODE:'live',ISSUE_02_PRICE:production.price,MEMBER_API:'on',SALES_ENABLED:'1',PARTS_ENABLED:'1',
      R2_ISSUE_01_KEY:pins[0].key,R2_ISSUE_02_KEY:pins[1].key,ISSUE_01_ETAG:pins[0].etag,ISSUE_02_ETAG:pins[1].etag}}
}
