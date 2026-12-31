// From the repository root with the monitor's playwright-core and WebKit installed:
// node next-cloudflare/cutover/build.mjs && node scripts/monitor/member-code-browser.mjs
// All HTTP requests are fulfilled locally or blocked.
import assert from 'node:assert/strict'
import {webkit,devices} from 'playwright-core'
import {fileURLToPath} from 'node:url'
import {resolve,sep} from 'node:path'

const root=fileURLToPath(new URL('../../qa/cutover-11/site/',import.meta.url))
const site='https://dustline.test'
const issue='/issues/issue-01/'
const email='reader+webtest@example.test'
const code='012345'
const token='f'.repeat(64)

// Draw a solid rectangle so that the reader test checks a rendered page without any customer files.
function samplePdf(){
  const commands='0 0 200 300 re f'
  let pdf='%PDF-1.4\n',xref='xref\n0 5\n0000000000 65535 f \n'
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300] /Resources << >> /Contents 4 0 R >>',
    '<< /Length '+commands.length+' >>\nstream\n'+commands+'\nendstream',
  ]
  objects.forEach((entry,index)=>{
    xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
    pdf+=(index+1)+' 0 obj\n'+entry+'\nendobj\n'
  })
  return pdf+xref+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF'
}

async function check(browser,flow,width){
  const mobile=devices['iPhone 13']
  const context=await browser.newContext({...mobile,viewport:{...mobile.viewport,width},locale:'ja-JP',serviceWorkers:'block'})
  const pending=[],verifications=[],errors=[]
  let member=null
  try {
    await context.route('**/*',async route=>{
      const req=route.request()
      const {origin,pathname}=new URL(req.url())
      if(origin!==site)return route.abort()
      const json=(data,status=200)=>route.fulfill({json:data,status})
      if(pathname==='/api/members/me')return json({member})
      if(pathname==='/api/members/request'||pathname==='/api/members/verify'){
        if(req.method()!=='POST'||req.headers().origin!==site)return json({},403)
        const body=req.postDataJSON()
        if(pathname.endsWith('/request')){
          pending.push(body)
          return json({ok:true},202)
        }
        verifications.push(body)
        if(body.code==='111111')return json({},429)
        if(body.token!==token&&body.code!==code)return json({},401)
        member={id:'fixture',email,email_confirmed_at:'2026-01-01T00:00:00.000Z'}
        return json({member})
      }
      if(pathname==='/api/reader/issue-01'&&member)return route.fulfill({contentType:'application/pdf',body:samplePdf()})
      if(req.method()!=='GET'||pathname.startsWith('/api/'))return route.abort()
      const path=resolve(root,pathname.endsWith('/')?'index.html':pathname.slice(1))
      if(!path.startsWith(resolve(root)+sep))return route.abort()
      return route.fulfill({path})
    })
    const page=await context.newPage()
    page.setDefaultTimeout(8000)
    page.on('pageerror',e=>errors.push(e.message))
    const button=name=>page.getByRole('button',{name,exact:typeof name==='string'})
    const field=page.getByRole('textbox',{name:'メールアドレス'})
    const input=page.locator('input[autocomplete=one-time-code]')
    const panel=page.locator('.member-access')
    const capture=async name=>{
      if(flow!=='link'||!process.argv.includes('--screenshots'))return
      await page.evaluate(()=>document.fonts.ready)
      const clip=await panel.evaluate(el=>{
        const {x,y,width,height}=el.getBoundingClientRect()
        return {x:x+scrollX,y:y+scrollY,width,height}
      })
      await page.screenshot({path:'qa/member-'+name+'-mobile.png',scale:'css',fullPage:true,clip})
    }
    const fits=async()=>assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),flow+' horizontal overflow')
    await page.clock.install()
    await page.goto(site+issue)
    await page.getByRole('link',{name:'登録済みの方はログイン'}).click()
    await field.waitFor()
    assert.equal(new URL(page.url()).searchParams.get('returnTo'),issue)
    assert.match(await panel.innerText(),/未登録/)
    await fits()
    await capture('login')
    const signup=flow==='signup'
    if(signup){
      await page.getByRole('link',{name:'初めての方は無料会員登録'}).click()
      await page.waitForURL(/account\/signup/)
      await field.fill(email)
      await button('メールを受け取る').click()
      assert.equal(pending.length,0)
      await page.locator('input[name=consent]').check()
    }else await field.fill(email)
    await button('メールを受け取る').click()
    await page.getByRole('status').filter({hasText:'10分以内'}).waitFor()
    const intent=signup?'signup':'login'
    assert.deepEqual(pending,[{email,intent,consent:signup}])
    await fits()
    await capture('code')
    if(flow==='expiry'){
      assert.match(await panel.innerText(),/未登録/)
      await button('メールアドレスを変更').click()
      await field.fill('another@example.test')
      await button('メールを受け取る').click()
      await input.waitFor()
      assert.equal(pending.at(-1).email,'another@example.test')
      await page.clock.fastForward(601000)
      await page.getByRole('alert').filter({hasText:/10分/}).waitFor()
      await field.waitFor()
      assert.equal(verifications.length,0)
      assert.ok(await page.evaluate(()=>!sessionStorage.getItem('dl-pending')))
      assert.deepEqual(errors,[])
      console.log('PASS',flow,width,'WebKit, address change, ten-minute expiry')
      return
    }
    if(flow==='link'){
      await page.goto(site+'/account/verify/#token='+token)
      await button('確認してログイン').waitFor()
      assert.equal(new URL(page.url()).hash,'')
      await button('確認してログイン').click()
    }else{
      if(flow==='login'){
        const resend=button(/メールを再送/)
        assert.ok(await resend.isDisabled())
        await page.clock.fastForward(61000)
        await resend.click()
        await page.getByRole('button',{name:/メールを再送.*秒/}).waitFor()
        assert.deepEqual(pending,[pending[0],pending[0]])
        const mail=await context.newPage()
        await mail.bringToFront()
        // Simulate a different browser rejecting the link, then resume in the original tab.
        await mail.goto(site+'/account/verify/#token='+'e'.repeat(64))
        await mail.getByRole('button',{name:'確認してログイン'}).click()
        await mail.getByRole('alert').filter({hasText:/6桁/}).waitFor({timeout:8000})
        await page.bringToFront()
        await mail.close()
        await page.reload()
        await input.waitFor()
        for(const [wrong,message] of [['999999',/認証できません/],['111111',/時間をおいて/]]){
          await input.fill(wrong)
          await button('ログインする').click()
          await page.getByRole('alert').filter({hasText:message}).waitFor()
          await fits()
        }
      }
      await input.fill('０１２３４５')
      assert.equal(await input.inputValue(),code)
      await button(signup?'登録を完了する':'ログインする').click()
    }
    await page.waitForURL(site+issue)
    assert.deepEqual(verifications.at(-1),flow==='link'?{token}:{email,intent,code})
    await page.locator('#reader-title').waitFor()
    const canvas=page.locator('canvas[aria-label*="1ページ"]')
    await canvas.waitFor()
    assert.ok(await canvas.evaluate(el=>el.getContext('2d').getImageData(el.width/2,el.height/2,1,1).data[3]===255))
    assert.ok(await page.evaluate(()=>!sessionStorage.getItem('dl-pending')))
    assert.deepEqual(errors,[])
    console.log('PASS',flow,width,'WebKit, local mock, first issue canvas')
  }finally{await context.close()}
}
const browser=await webkit.launch()
try{
  for(const [flow,width] of [['link',375],['login',320],['signup',390],['expiry',320]])await check(browser,flow,width)
}finally{await browser.close()}
