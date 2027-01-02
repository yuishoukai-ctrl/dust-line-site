import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {fixture as p,required} from './target.mjs'
import {verifyExisting} from './ongoing.mjs'
const output=process.env.DUSTLINE_TEST_OUTPUT
const json=async f=>JSON.parse(await readFile(f,'utf8'))
const base=await json('wrangler.json')
const report=await json('qa/release-13/release-check.json')
const worker=await readFile('qa/release-13/candidate.mjs')
const v='d1000000-0000-0000-0000-000000000001'
const bindings=[
  {name:'DB',type:'d1',id:p.db},{name:'MAGAZINES',type:'r2_bucket',bucket_name:p.bucket},
  {name:'ASSETS',type:'assets'},{name:'MEMBER_EMAIL',type:'send_email'},{name:'CONTACT_EMAIL',type:'send_email'},
  {name:'CONTACT_RATE_LIMIT',type:'ratelimit'},{name:'MEMBER_RATE_LIMIT',type:'ratelimit'},
  ...required.map(name=>({name,type:'secret_text'})),
  ...Object.entries({MEMBER_ORIGIN:p.origin,CUTOVER_ID:p.binding,STRIPE_MODE:'live',ISSUE_02_PRICE:p.price,
    MEMBER_API:'on',SALES_ENABLED:'1',PARTS_ENABLED:'1',R2_ISSUE_01_KEY:'issue-01/v23.pdf',R2_ISSUE_02_KEY:'issue-02/v49.pdf',
    ISSUE_01_ETAG:'a099746352844ab3832a2c761b792416',ISSUE_02_ETAG:'13b550439e35cf2e3651863a5d0e844b'
  }).map(([name,text])=>({name,type:'plain_text',text}))
]
const given={base,report,worker,backend:'cloudflare-d1',ref:'refs/heads/main',account:p.account,
  deployment:{versions:[{version_id:v,percentage:100}]},version:{id:v,resources:{bindings}}}
const simulated=verifyExisting(given)
assert.equal(simulated.name,p.worker)
assert.equal(simulated.workers_dev,false)
assert.equal(simulated.preview_urls,false)
assert.ok(!simulated.routes&&!simulated.route&&!simulated.env)
assert.equal(simulated.d1_databases[0].database_id,p.db)
const denied=[]
for(const [label,change] of Object.entries({
  legacy:x=>x.version.resources.bindings=x.version.resources.bindings.filter(b=>['ASSETS','CONTACT_EMAIL','CONTACT_RATE_LIMIT'].includes(b.name)),
  noFlag:x=>x.backend='',branch:x=>x.ref='refs/heads/other',wrongAccount:x=>x.account='no',
  partial:x=>x.deployment.versions[0].percentage=5,otherVersion:x=>x.version.id='other',
  wrongDb:x=>x.version.resources.bindings[0].id='other',wrongBucket:x=>x.version.resources.bindings[1].bucket_name='other',
  missingSecret:x=>x.version.resources.bindings=x.version.resources.bindings.filter(b=>b.name!==required[0]),
  stoppedSales:x=>x.version.resources.bindings.find(b=>b.name==='SALES_ENABLED').text='0',
  changedBook:x=>x.version.resources.bindings.find(b=>b.name==='ISSUE_02_ETAG').text='old',
  missingMail:x=>x.version.resources.bindings=x.version.resources.bindings.filter(b=>b.name!=='MEMBER_EMAIL'),
  legacyEndpoint:x=>x.report.legacyEndpoint=true,invalidBundle:x=>x.worker='changed'
})){
  const data=structuredClone(given)
  change(data);assert.throws(()=>verifyExisting(data),/NOT_ENABLED|ACTIVE_VERSION_REQUIRED|UNVERIFIED_BUILD|OLD_OR_UNKNOWN_SITE|MISSING_BINDING|MISSING_SECRET|SETTINGS_CHANGED/)
  denied.push(label)
}
await writeFile(join(output,'post-migration-guard.json'),JSON.stringify({network:false,deployed:false,fixtureAccepted:true,denied},null,2)+'\n')
console.log('OFFLINE_GUARD_OK',denied.length)
