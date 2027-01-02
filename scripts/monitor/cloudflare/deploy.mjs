import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { editions } from './reader-payments.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const digest = value => createHash('sha256').update(value).digest('hex')
const assert = (ok, code) => { if (!ok) throw Error(code) }

// Keep production identifiers out of source control. These two checks correspond
// to next-cloudflare/release/ongoing.mjs and must be reviewed on migration.
export function verifiedConfig(base, account, version) {
  const find = (name,type) => version.resources.bindings.find(b => b.name === name && b.type === type)
  const value = name => find(name,'plain_text')?.text
  const db = find('DB','d1')?.id
  const bucket = find('MAGAZINES','r2_bucket')?.bucket_name
  assert(base.name === 'dustline-health-monitor' && base.main === './worker.mjs' &&
    base.workers_dev === false && base.preview_urls === false && !base.routes && !base.route && !base.env &&
    base.send_email?.length === 1 && base.send_email[0].destination_address === 'dustlineadv@gmail.com', 'WRONG_MONITOR')
  assert(digest(account) === '3de071b70d27f5645356fb5db9ede9451344fd3417088ab3fddca5c6ceee2892' &&
    digest([account,db,value('ISSUE_02_PRICE')].join('|')) === 'b373a77d4b2923ea88031ccbe061296df745b954a8816c6a5f1761818e203c67' &&
    value('STRIPE_MODE') === 'live' && value('MEMBER_ORIGIN') === 'https://dustline.jp' &&
    bucket === 'dustline-magazines', 'WRONG_PRODUCTION')
  for (const edition of editions) {
    const key = edition.slug.toUpperCase().replace('-','_')
    assert(value('R2_'+key+'_KEY') === edition.key && value(key+'_ETAG') === edition.etag, 'UNKNOWN_EDITION')
  }
  return {...base, main:join(here,'worker.mjs'), account_id:account,
    vars:{PUBLICATION_ACCOUNT:account}, secrets:{required:['PUBLICATION_READ_TOKEN']},
    d1_databases:[{binding:'DB',database_id:db,database_name:'dustline-members-live'}],
    r2_buckets:[{binding:'MAGAZINES',bucket_name:bucket}]}
}

function deploy() {
  assert(process.argv.length === 3 && ['--dry-run','--deploy'].includes(process.argv[2]),'EXPLICIT_MODE_REQUIRED')
  const account = process.env.CLOUDFLARE_ACCOUNT_ID
  assert(account, 'ACCOUNT_REQUIRED')
  const cli = process.env.DUSTLINE_WRANGLER_JS || join(dirname(createRequire(import.meta.url).resolve('wrangler/package.json')), 'bin/wrangler.js')
  const read = (...args) => JSON.parse(execFileSync(process.execPath, [cli,...args,'--name','dust-line-site','--json'],
    {cwd:here,encoding:'utf8',stdio:['ignore','pipe','pipe'],windowsHide:true,timeout:45000}))
  const latest = read('deployments','list').sort((a,b) => Date.parse(b.created_on)-Date.parse(a.created_on))[0]
  assert(latest?.versions?.length === 1 && latest.versions[0].percentage === 100,'SINGLE_VERSION_REQUIRED')
  const id = latest.versions[0].version_id
  const version = read('versions','view',id)
  assert(version.id === id,'UNEXPECTED_SITE_VERSION')
  const base = JSON.parse(readFileSync(join(here,'wrangler.json'),'utf8'))
  const config = verifiedConfig(base,account,version)
  if (process.argv[2] === '--deploy') {
    // Wrangler lists names only. The monitoring credential never enters the build.
    const secrets = JSON.parse(execFileSync(process.execPath,
      [cli,'secret','list','--name',config.name,'--format','json'],
      {cwd:here,encoding:'utf8',stdio:['ignore','pipe','pipe'],windowsHide:true,timeout:45000}))
    assert(secrets.some(s => s.name === 'PUBLICATION_READ_TOKEN' && s.type === 'secret_text'),
      'MONITOR_READ_SECRET_REQUIRED')
  }
  const dir = mkdtempSync(join(tmpdir(),'dustline-health-'))
  const file = join(dir,'wrangler.json')
  try {
    writeFileSync(file,JSON.stringify(config),{mode:0o600,flag:'wx'})
    execFileSync(process.execPath,[cli,'deploy','--name',base.name,'--config',file,
      ...(process.argv[2]==='--dry-run'?['--dry-run']:[])],{cwd:here,stdio:'inherit',windowsHide:true})
  } finally {
    rmSync(file,{force:true})
    try { rmdirSync(dir) } catch { /* leave any Wrangler cache to the operating system */ }
  }
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { deploy() }
  catch (e) {
    console.error('Monitor deployment stopped', /^[A-Z_]+$/.test(e.message) ? e.message : e.name)
    process.exitCode = 1
  }
}
