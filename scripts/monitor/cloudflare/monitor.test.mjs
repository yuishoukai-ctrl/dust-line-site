import { test } from 'node:test'
import assert from 'node:assert/strict'
import { probe } from './checks.mjs'
import { report } from './notify.mjs'
import { publicationChecks } from './publication.mjs'
import { readFile } from 'node:fs/promises'

const config = JSON.parse(await readFile(new URL('./wrangler.json', import.meta.url)))
const script = '/assets/index-AB12-x.js'
const api = '/api/members/request'
const catalog = '/api/catalog/issue-02'
function fixture(override) {
  const requests = [], delays = []
  const fetch = async (url, options) => {
    const {origin,pathname:path} = new URL(url)
    assert.equal(origin, 'https://dustline.jp')
    assert.equal(options.redirect, 'manual')
    assert.equal(options.cache, 'no-store')
    requests.push(path)
    if (path === api) {
      assert.equal(options.method, 'POST')
      assert.equal(options.headers.Origin, origin)
      assert.deepEqual(JSON.parse(options.body), { intent:'login', email:'dustline-cf-monitor@example.invalid' })
    } else assert.equal(options.method, 'GET')
    const changed = override?.(path, requests.filter(x=>x===path).length)
    if (changed) return changed
    if (path === api) return Response.json({ok:true},{status:202})
    if (path === catalog) return Response.json({id:'issue-02',on_sale:true,price_jpy:1480,currency:'JPY'})
    if (path === script) return new Response('members/request fetch(`/api/`+e,{referrerPolicy:`origin`})', {headers:{'content-type':'text/javascript'}})
    const title = { '/account/login/':'ログイン', '/issues/issue-01/':'創刊号', '/magazine/issue-02/':'第2号' }[path]
    assert.ok(title)
    return new Response('<title>DUST LINE '+title+'</title><div id="root"><script src="'+script+'"></script>',{headers:{'content-type':'text/html'}})
  }
  return { requests, delays, run:extra=>probe(fetch, async ms=>delays.push(ms), extra) }
}

const configReader = { PUBLICATION_ACCOUNT:'a'.repeat(32), PUBLICATION_READ_TOKEN:'test-only-token' }
const clean = { enabled:false, previews_enabled:false }
const domains = ['dustline.jp', 'www.dustline.jp'].map(hostname => ({
  hostname, service:'dust-line-site', environment:'production', enabled:true, previews_enabled:false,
}))
function controlPlane(override) {
  const calls = []
  const checks = publicationChecks(configReader, async (url, options) => {
    const base = 'https://api.cloudflare.com/client/v4/accounts/' + configReader.PUBLICATION_ACCOUNT + '/workers/'
    assert.ok(url.startsWith(base))
    assert.equal(options.method, 'GET')
    assert.equal(options.redirect, 'error')
    assert.equal(options.headers.Authorization, 'Bearer test-only-token')
    const path = url.slice(base.length)
    calls.push(path)
    const result = path === 'domains' ? domains : path.endsWith('/previews') ? [] : clean
    return override?.(path, calls.filter(p => p === path).length) ?? Response.json({success:true, result})
  })
  return { calls, checks }
}
test('read the two Worker settings, branch previews and custom domains without contacting alternate URLs',async()=>{
  const { calls, checks } = controlPlane()
  assert.deepEqual(await fixture().run(checks), {checked:10,retried:0,errors:[]})
  assert.deepEqual(calls.sort(), [
    'domains','scripts/dust-line-site/subdomain','scripts/dustline-health-monitor/subdomain',
    'workers/dust-line-site/previews','workers/dustline-health-monitor/previews',
  ])
})
test('notify on exposure, retry only the affected setting, then notify on recovery',async()=>{
  const f = fixture()
  const { checks, calls } = controlPlane(path => path === 'scripts/dust-line-site/subdomain'
    ? Response.json({success:true,result:{...clean,enabled:true}}) : undefined)
  const { errors } = await f.run(checks)
  assert.deepEqual(f.delays,[30000])
  assert.equal(calls.length,6)
  assert.equal(errors.length,1)
  assert.match(errors[0].detail,/workers\.dev/)
  const {send,mails} = mock()
  assert.equal(await send(1,errors),'alarm')
  assert.equal(await send(2,errors),'quiet')
  assert.equal(await send(3,[]),'recovered')
  assert.match(mails[0].subject,/公式サイトの標準URL/)
  assert.doesNotMatch(JSON.stringify(mails),/test-only-token|api\.cloudflare/)
})
test('version URLs, previews, domain reassignment, incomplete responses and lost read access cannot pass',async()=>{
  for (const [index, result] of [
    [2, {...clean,previews_enabled:true}], [0, {enabled:false}], [1, [{name:'test'}]],
    [3, {}], [4, domains.slice(1)], [4, [...domains,{service:'dustline-health-monitor'}]],
    [4, domains.map(d=>({...d,previews_enabled:true}))], [4,domains.map(d=>({...d,environment:'other'}))],
  ]) {
    const {checks}=controlPlane(()=>Response.json({success:true,result}))
    await assert.rejects(checks[index][1]())
  }
  const missing = publicationChecks({},()=>assert.fail('must not request without a secret'))
  await assert.rejects(missing[0][1](), /認証情報/)
  const { checks } = controlPlane(()=>new Response('private body',{status:403}))
  const { errors } = await fixture().run(checks)
  assert.equal(errors.length,5)
  assert.match(errors[0].detail,/HTTP 403/)
  assert.doesNotMatch(JSON.stringify(errors),/private body|test-only-token/)
  const incomplete = controlPlane(()=>Response.json({success:true,result:[],result_info:{total_count:1}}))
  await assert.rejects(incomplete.checks[1][1](),/全件/)
})

test('no public worker, fixed schedule and restricted email', () => {
  assert.equal(config.workers_dev,false)
  assert.equal(config.preview_urls,false)
  assert.deepEqual(config.triggers.crons,['*/15 * * * *'])
  assert.equal(config.send_email[0].destination_address,'dustlineadv@gmail.com')
  assert.ok(!config.routes && !config.d1_databases && !config.r2_buckets)
})
test('normal operation sends only the reserved login POST', async () => {
  const f = fixture()
  assert.deepEqual(await f.run(), {checked:5,retried:0,errors:[]})
  assert.equal(f.requests.length,6)
  assert.deepEqual(f.delays,[])
})
test('temporary failure retries only that endpoint',async()=>{
  const f = fixture((p,n)=>p===api && n===1 && new Response(null,{status:403}))
  assert.deepEqual(await f.run(),{checked:5,retried:1,errors:[]})
  assert.deepEqual(f.delays,[30000])
  assert.equal(f.requests.at(-1),api)
  assert.equal(f.requests.length,7)
})
test('catch persistent login 403 and stopped sales, redact response',async()=>{
  const f = fixture(p=>p===api ? new Response('PRIVATE',{status:403}) :
    p===catalog && Response.json({id:'issue-02',on_sale:false}))
  const r = await f.run()
  assert.equal(r.errors.length,2)
  assert.equal(r.errors[0].detail,'HTTP 403')
  assert.deepEqual(f.delays,[30000])
  assert.ok(!JSON.stringify(r).includes('PRIVATE'))
})
test('detect missing WebKit fix, redirects and timeouts',async()=>{
  const f = fixture(p=>{
    if (p===script) return new Response('members/request fetch("/api/"+p,{}); unrelated={referrerPolicy:"origin"}',{headers:{'content-type':'application/javascript'}})
    if (p===api) throw Error('PRIVATE')
    if (p===catalog) return Response.redirect('https://example.invalid')
  })
  const r = await f.run()
  assert.equal(r.errors.length,3)
  assert.ok(!JSON.stringify(r).includes('PRIVATE'))
})
function mock() {
  let data
  const storage={ get:async()=>data, put:async(_,value)=>{data=value} }
  const mails=[]
  const send=(time,errors=[],mail={send:async msg=>mails.push(msg)})=>report(storage,mail,{errors,time})
  return {send,mails}
}
const fail=[{name:'ログイン申請',detail:'HTTP 403'}]
test('one test on activation, one incident, reminder after six hours, recovery',async()=>{
  const {send,mails}=mock()
  assert.equal(await send(1),'ready')
  assert.equal(await send(2),'quiet')
  assert.equal(await send(3,fail),'alarm')
  assert.equal(await send(3,fail),'stale')
  assert.equal(await send(4,fail),'quiet')
  assert.equal(await send(21600003,fail),'reminder')
  assert.equal(await send(21600004),'recovered')
  assert.equal(await send(21600005),'quiet')
  assert.equal(mails.length,4)
  assert.match(mails[1].text,/HTTP 403/)
  for(const message of mails) {
    assert.equal(message.to,config.send_email[0].destination_address)
    assert.ok(config.send_email[0].allowed_sender_addresses.includes(message.from.email))
  }
})
test('do not mark unsent alerts delivered',async()=>{
  const {send,mails}=mock()
  await assert.rejects(send(1,fail,{send:async()=>{throw Error('mail down')}}))
  assert.equal(await send(2,fail),'alarm')
  assert.equal(mails.length,1)
})
