import {useEffect,useState} from 'react'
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
// The in-app browser may reload when returning from Mail. Keep just the request
// in this tab for ten minutes. Neither the code nor the link goes into storage.
const pendingKey='dl-pending'
const lifetime=600000
function restore(intent){
  try{
    const saved=JSON.parse(sessionStorage.getItem(pendingKey))
    const age=Date.now()-saved?.at
    if(saved?.intent===intent&&age>=0&&age<lifetime&&typeof saved.email==='string')return saved
  }catch{/* Storage may be blocked. The current form still works. */}
  return null
}
function remember(pending){
  try{
    if(pending){
      sessionStorage.setItem(key,target())
      sessionStorage.setItem(pendingKey,JSON.stringify(pending))
    }else{
      sessionStorage.removeItem(pendingKey)
      sessionStorage.removeItem(key)
    }
  }catch{/* Stay in memory only. */}
}
function linkDestination(){
  try{return safeLocalReturnPath(sessionStorage.getItem(key),location.origin)}catch{return target()}
}

const remaining=at=>Math.max(0,Math.ceil((at+60000-Date.now())/1000))
function Resend({at,busy,onClick}){
  const [seconds,setSeconds]=useState(()=>remaining(at))
  useEffect(()=>{
    const timer=setInterval(()=>{
      const left=remaining(at)
      setSeconds(left)
      if(!left)clearInterval(timer)
    },1000)
    return ()=>clearInterval(timer)
  },[at])
  return <button type="button" disabled={busy||seconds>0} onClick={onClick}>
    メールを再送{seconds>0&&`（${seconds}秒）`}
  </button>
}

function AccessPage({view,session}){
  const signup=view==='signup',verify=view==='verify',intent=signup?'signup':'login'
  const [pending,setPending]=useState(()=>verify||session?null:restore(intent))
  const [email,setEmail]=useState(pending?.email||'')
  const [code,setCode]=useState('')
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  useEffect(()=>{
    if(session){remember(null);return}
    if(!pending)return
    const timer=setTimeout(()=>{
      remember(null)
      setPending(null)
      setCode('')
      setError('10分が経過しました。もう一度メールを受け取ってください。')
    },pending.at+lifetime-Date.now())
    return ()=>clearTimeout(timer)
  },[pending,session])
  if(session)return <section className="member-panel"><a className="member-button" href={target()}>ログイン済みです。続ける</a></section>

  async function run(action){
    if(busy)return
    setBusy(true);setError('')
    try{await action()}
    catch(e){
      const status=e.context?.status
      if(status===429)setError('少し時間をおいてお試しください。')
      else if(status===401)setError(verify?
        'リンクを使えません。申請した画面に戻り、メールの6桁の認証コードを入力してください。':
        '認証できませんでした。最新のメールのコードを確認し、期限が切れた場合は再送してください。')
      else setError('現在手続きを受け付けられません。時間をおいてお試しください。')
    }finally{setBusy(false)}
  }
  function request(address,consent){
    return run(async()=>{
      await api('members/request',{intent,email:address,consent})
      const next={intent,email:address,at:Date.now()}
      setEmail(address)
      remember(next)
      setPending(next)
      setCode('')
    })
  }
  function submit(e){
    e.preventDefault()
    if(!verify&&!pending){
      const form=new FormData(e.currentTarget)
      return request(form.get('email').trim(),form.has('consent'))
    }
    return run(async()=>{
      await api('members/verify',verify?{token}:{email,intent,code})
      token=''
      const dest=verify?linkDestination():target()
      remember(null)
      location.replace(dest)
    })
  }
  function changeAddress(){
    remember(null)
    setPending(null)
    setCode('')
    setError('')
  }
  return <section className="member-panel member-access">
    <h2>{verify?'メールアドレスの確認':pending?'認証コードを入力':signup?'無料会員登録':'会員ログイン'}</h2>
    {pending?<p role="status">メールを確認し、<strong>10分以内</strong>にこの画面へ戻ってください。同じブラウザならメールのリンクでも認証できます。</p>:
      !verify&&<p>{signup?'創刊号は無料で読めます。メールに届く6桁のコードかリンクで登録を完了してください。':
        '購入済みの方も、登録時と同じメールアドレスを入力してください。これまでのパスワードは不要です。'}</p>}
    <form className="member-form" onSubmit={submit}>
      {pending?<label>6桁の認証コード
        <input type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
          value={code} onChange={e=>setCode(e.target.value.replace(/[０-９]/g,d=>String(d.charCodeAt(0)-0xFF10)).replace(/\s/g,''))}
          maxLength={6} required readOnly={busy}/>
      </label>:!verify&&<>
        <label>メールアドレス<input type="email" name="email" autoComplete="email" maxLength={254}
          value={email} onChange={e=>setEmail(e.target.value)} required readOnly={busy}/></label>
        {signup&&<label className="member-check"><input name="consent" type="checkbox" required disabled={busy}/><span><a href="/privacy/">プライバシーポリシー</a>を確認しました</span></label>}
      </>}
      {error&&<p role="alert" className="member-message member-message--error">{error}</p>}
      {verify&&!token?<p>確認メールのリンクを開くか、申請した画面で6桁の認証コードを入力してください。</p>:
        <button type="submit" className="member-button member-button--accent" disabled={busy}>
          {busy?'処理中…':verify?'確認してログイン':!pending?'メールを受け取る':signup?'登録を完了する':'ログインする'}
        </button>}
    </form>
    {pending&&<>
      <div className="member-code-actions">
        <Resend key={pending.at} at={pending.at} busy={busy} onClick={()=>request(email,signup)}/>
        <button type="button" disabled={busy} onClick={changeAddress}>メールアドレスを変更</button>
      </div>
      <p className="member-code-hint">Instagramから開いた方は、Instagramに戻ってコードを入力してください。5回間違えた場合は再送してください。</p>
    </>}
    <div className="member-switch">
      {pending&&<p>メールが届かない場合は迷惑メールもご確認ください。</p>}
      {!verify&&<p>{signup?'登録済みの方はログイン画面からお進みください。':
        '未登録の方や登録が完了していない方には、ログインメールは届きません。'}</p>}
      <a href={authPath(signup||verify?'/account/login/':'/account/signup/',verify?linkDestination():target())}
        onClick={verify?undefined:changeAddress}>{signup||verify?'会員ログイン':'初めての方は無料会員登録'}</a>
    </div>
  </section>
}
