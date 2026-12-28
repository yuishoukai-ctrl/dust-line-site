import {useState} from 'react'
import {safeLocalReturnPath,authPath} from '../../src/lib/member-navigation.js'

const answer=async fn=>{try{return {data:await fn(),error:null}}catch(error){return {data:null,error}}}
async function api(path,body,timeout=15000){
  // With the site's no-referrer default, WebKit can send Origin: null on same-origin POSTs.
  // Send only the origin for these requests, keeping the Worker's exact-origin check.
  const res=await fetch('/api/'+path,{method:body?'POST':'GET',mode:'same-origin',credentials:'same-origin',
    cache:'no-store',redirect:'error',signal:AbortSignal.timeout(timeout),
    ...(body?{referrerPolicy:'origin',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})})
  if(!res.ok)throw Object.assign(new Error('REQUEST_FAILED'),{context:res})
  return res.json()
}
const me=async()=>{const {member}=await api('members/me');return member?{user:member}:null}
const catalog=()=>api('catalog/issue-02')
export const isSupabaseConfigured=true
export const supabase={
  usesMemberCookie:true,AccessPage,
  auth:{
    getSession:()=>answer(async()=>({session:await me()})),
    async signOut(){await api('members/logout',{});return {error:null}},
    onAuthStateChange(fn){
      const sync=()=>me().then(s=>fn('SESSION',s)).catch(()=>fn('SIGNED_OUT',null))
      window.addEventListener('pageshow',sync)
      return {data:{subscription:{unsubscribe:()=>window.removeEventListener('pageshow',sync)}}}
    },
  },
  functions:{invoke:(name,{body,timeout})=>answer(()=>name==='issue-checkout'?api('commerce/issue-checkout',body,timeout):Promise.reject(Error()))},
  onSale:async()=>(await catalog()).on_sale===true,
  issue:async id=>id==='issue-02'?catalog():null,
  library:async()=> (await api('library')).issues.includes('issue-02')?[await catalog()]:[],
}

export const notificationsOff={notify_events:false,notify_new_issues:false}
export const loadMembership=(_,id)=>api('members/settings',{id})
export const savePreferences=(_,id,values)=>api('members/preferences',{...values,id})
export const requestWithdrawal=(_,id)=>api('members/withdraw',{id})

const target=()=>safeLocalReturnPath(new URLSearchParams(location.search).get('returnTo'),location.origin)
const key='dl-return'
// Remove the single-use token before mounting the UI or running analytics.
let token=''
if(typeof location!=='undefined'&&location.pathname==='/account/verify/'&&location.hash.startsWith('#token=')){
  token=new URLSearchParams(location.hash.slice(1)).get('token')
  history.replaceState(null,'','/account/verify/')
}
function AccessPage({view,session}){
  const signup=view==='signup',verify=view==='verify'
  const [busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState('')
  if(session)return <section className="member-panel"><a className="member-button" href={target()}>ログイン済みです。続ける</a></section>
  async function submit(e){
    e.preventDefault()
    if(busy)return
    setBusy(true);setError('')
    try{
      if(verify){
        await api('members/verify',{token})
        token=''
        const dest=safeLocalReturnPath(sessionStorage.getItem(key),location.origin)
        sessionStorage.removeItem(key)
        location.replace(dest)
        return
      }
      const form=new FormData(e.currentTarget)
      await api('members/request',{intent:signup?'signup':'login',email:form.get('email'),consent:form.has('consent')})
      sessionStorage.setItem(key,target())
      setSent(true)
    }catch(e){setError(e.context?.status===429?'少し時間をおいてお試しください。':verify?'リンクが無効です。申請したブラウザで開くか、もう一度お申し込みください。':'現在手続きを受け付けられません。時間をおいてお試しください。')}
    finally{setBusy(false)}
  }
  return <section className="member-panel">
    <h2>{verify?'メールアドレスの確認':signup?'無料会員登録':'会員ログイン'}</h2>
    {sent?<p role="status">手続きが可能な場合はメールが届きます。10分以内に、このブラウザでリンクを開いてください。別のブラウザが開いた場合は、リンクをコピーしてこちらで開き直してください。</p>:
      <form className="member-form" onSubmit={submit}>
        {!verify&&<><label>メールアドレス<input type="email" name="email" autoComplete="email" maxLength={254} required/></label>
        {signup?<label className="member-check"><input name="consent" type="checkbox" required/><span><a href="/privacy/">プライバシーポリシー</a>を確認しました</span></label>:
          <p>登録済みの方も、これからはメールのリンクでログインできます。これまでのパスワードは不要です。</p>}</>}
        {verify&&!token?<p>確認メールのリンクから開いてください。</p>:
          <button type="submit" className="member-button member-button--accent" disabled={busy}>{busy?'処理中…':verify?'確認してログイン':'メールを受け取る'}</button>}
      </form>}
    {error&&<p role="alert">{error}</p>}
    <a className="member-text-link" href={authPath(signup||verify?'/account/login/':'/account/signup/',target())}>{signup||verify?'会員ログイン':'初めての方は無料会員登録'}</a>
  </section>
}
