// Only update the pinned, fully active deployment. Never create a database or change its state.
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,rm} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {fixture,config,editions,required} from './target.mjs'
const must = (condition, reason) => { if (!condition) throw Error(reason) }
import {createHash} from 'node:crypto'

const tags=['a099746352844ab3832a2c761b792416','13b550439e35cf2e3651863a5d0e844b']
const digest = value => createHash('sha256').update(value).digest('hex')
const correctAccount = account => typeof account === 'string' && digest(account) === '3de071b70d27f5645356fb5db9ede9451344fd3417088ab3fddca5c6ceee2892'

function pinnedTarget(account, version) {
  const bindings = version?.resources?.bindings ?? []
  const db = bindings.find(b => b.name === 'DB' && b.type === 'd1')?.id
  const price = bindings.find(b => b.name === 'ISSUE_02_PRICE' && b.type === 'plain_text')?.text
  must(correctAccount(account) && digest([account, db, price].join('|')) === 'b373a77d4b2923ea88031ccbe061296df745b954a8816c6a5f1761818e203c67', 'OLD_OR_UNKNOWN_SITE')
  return {...fixture, account, db, price, binding:'members-20261218-' + db}
}

export function verifyExisting({deployment,version,base,report,worker,backend,account,ref},p=fixture){
  must(backend==='cloudflare-d1'&&ref==='refs/heads/main'&&account===p.account,'NOT_ENABLED')
  must(deployment?.versions?.length===1&&deployment.versions[0].percentage===100&&
    version?.id&&version.id===deployment.versions[0].version_id,'ACTIVE_VERSION_REQUIRED')
  must(report?.dashboardMatch===true&&report.turnstile===true&&report.api===true&&report.auth===true&&
    report.privacy===true&&report.legacyEndpoint===false&&report.html>=58&&
    report.workerSha256===createHash('sha256').update(worker).digest('hex'),'UNVERIFIED_BUILD')
  const next=config(base,editions.map(([key,bytes,sha],i)=>({key,bytes,sha,etag:tags[i]})),p)
  const bindings=version.resources?.bindings??[]
  const has=(name,type)=>bindings.find(b=>b.name===name&&b.type===type)
  must(has('DB','d1')?.id===p.db&&has('MAGAZINES','r2_bucket')?.bucket_name===p.bucket,'OLD_OR_UNKNOWN_SITE')
  must(has('ASSETS','assets')&&has('CONTACT_EMAIL','send_email')&&has('MEMBER_EMAIL','send_email')&&
    has('MEMBER_RATE_LIMIT','ratelimit')&&has('CONTACT_RATE_LIMIT','ratelimit'),'MISSING_BINDING')
  for(const name of required)must(has(name,'secret_text'),'MISSING_SECRET')
  for(const [key,value] of Object.entries(next.vars)){
    must(has(key,'plain_text')?.text===value,'SETTINGS_CHANGED')
  }
  return next
}

async function prepare(){
  const dir='qa/release-13/',output=dir+'wrangler.ongoing.json'
  await rm(output,{force:true})
  const {DUSTLINE_MEMBER_BACKEND:backend,CLOUDFLARE_ACCOUNT_ID:account,GITHUB_REF:ref}=process.env
  must(correctAccount(account)&&backend==='cloudflare-d1'&&ref==='refs/heads/main','NOT_ENABLED')
  const json=async f=>JSON.parse(await readFile(f,'utf8'))
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args,'--name',fixture.worker,'--json'],{
    stdio:['ignore','pipe','pipe'],windowsHide:true,timeout:30000,encoding:'utf8'
  }))
  const deployment=run('deployments','list').sort((a,b)=>Date.parse(b.created_on)-Date.parse(a.created_on))[0]
  const id=deployment?.versions?.[0]?.version_id
  must(/^[a-f0-9-]{36}$/.test(id),'VERSION_UNAVAILABLE')
  const version=run('versions','view',id)
  const verified=verifyExisting({deployment,version,backend,account,ref,base:await json('wrangler.json'),
    report:await json(dir+'release-check.json'),worker:await readFile(dir+'candidate.mjs')},pinnedTarget(account,version))
  await writeFile(output,JSON.stringify(verified,null,2)+'\n',{flag:'wx'})
  console.log('EXISTING_D1_DEPLOYMENT_VERIFIED')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{await prepare()}catch(e){
    console.error('DEPLOYMENT_STOPPED',/^[A-Z_]{3,40}$/.test(e.message)?e.message:e.name)
    process.exitCode=1
  }
}
