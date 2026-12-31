import { useEffect, useMemo, useRef, useState } from 'react'
import { isSupabaseConfigured, supabase } from './lib/supabaseClient'
import { trackAnalyticsEvent } from './lib/analytics'
import { runAuthAction } from './lib/authAction'
import { isRecoveryPage, isRecoverySession, changeRecoveredPassword } from './lib/passwordRecovery'
import {
  clearVerificationEmail,
  getVerificationEmail,
  storeVerificationEmail,
} from './lib/verificationEmail'
import {
  journal, issues, firstIssue, getIssue, canReadIssue,
  getIssueDateLabel, getIssueReadLabel, getIssueEditionLabel, getIssueDescription,
} from './member-content'
import { safeLocalReturnPath, authPath, membershipPath } from './lib/member-navigation'
import MembershipSettings from './MembershipSettings'
import { downloadIssuePdf, loadIssuePdf } from './lib/issue-reader'
import PdfMagazineViewer from './PdfMagazineViewer'
import './member-pages.css'
import { loadPaidIssueMetadata, loadPurchasedIssues } from './lib/issue-checkout'

const pageTitles = {
  signup: '無料会員登録｜DUST LINE',
  login: '会員ログイン｜DUST LINE',
  verify: 'メール確認｜DUST LINE',
  reset: supabase?.AccessPage ? '会員ログイン｜DUST LINE' : 'パスワード再設定｜DUST LINE',
  library: 'マイライブラリ｜DUST LINE',
  issue: 'DUST LINE 創刊号｜会員閲覧',
}

const useReturnTo = () => useMemo(() => safeLocalReturnPath(
  new URLSearchParams(window.location.search).get('returnTo'), window.location.origin,
), [])

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  )
}

function useAuthSession() {
  const [session, setSession] = useState(null)
  const [recovering, setRecovering] = useState(false)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return undefined
    }

    let active = true
    const applySession = nextSession => {
      setSession(nextSession)
      setRecovering(isRecoverySession(supabase, nextSession))
      setLoading(false)
    }
    let receivedEvent = false
    supabase.auth.getSession().then(({ data, error }) => {
      if (active && !receivedEvent) applySession(error ? null : data.session ?? null)
    }).catch(() => {
      if (active) setLoading(false)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      receivedEvent = true
      applySession(nextSession)
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  return { session, loading, recovering }
}

function SetupNotice() {
  return (
    <section className="member-panel member-panel--notice" aria-labelledby="member-setup-title">
      <p className="member-kicker">MEMBER ACCESS / PREPARING</p>
      <h2 id="member-setup-title">会員ページは、現在接続準備中です。</h2>
      <p>ただいま会員ページをご利用いただけません。時間を置いて、もう一度お試しください。</p>
      {import.meta.env.DEV && (
        <p className="member-dev-note">開発メモ：`.env.local` に `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を設定してください。</p>
      )}
      <a className="member-text-link" href="/offroad-bike-magazine/">DUST LINEについて見る <Arrow /></a>
    </section>
  )
}

function LoadingPanel() {
  return (
    <section className="member-panel member-panel--loading" aria-live="polite">
      <span className="member-spinner" aria-hidden="true" />
      <p>会員情報を確認しています。</p>
    </section>
  )
}

function AuthRequired({ returnPath, issue }) {
  const loginHref = authPath('/account/login/', returnPath)
  useEffect(() => {
    trackAnalyticsEvent('library_guest_view')
  }, [])

  return (
    <section className="member-panel member-panel--gate" aria-labelledby="member-gate-title">
      <p className="member-kicker">MEMBERS ONLY</p>
      <h2 id="member-gate-title">{issue ? `${issue.issueNumber}を読む` : 'マイライブラリ'}</h2>
      <p>{supabase?.AccessPage ? '初めての方は無料会員登録へ。登録済みの方は、メールに届く6桁の認証コードかリンクでログインすると、誌面を開けます。' : 'ログインして誌面を開きます。初めての方は会員登録後、確認メールに記載された6桁コードを入力してください。'}</p>
      {issue && <p>{getIssueDescription(issue)} {issue.accessLabel}。</p>}
      <div className="member-actions">
        <a className="member-button member-button--accent" href={authPath('/account/signup/', returnPath)} onClick={() => trackAnalyticsEvent('signup_cta_click')}>無料会員登録 <Arrow /></a>
        <a className="member-button member-button--outline" href={loginHref}>登録済みの方はログイン</a>
      </div>
      {issue?.slug === 'issue-01' && (
        <p><a className="member-text-link" href="/magazine/issue-02/">第2号「ユーラシア大陸横断。」の目次・購入へ <Arrow /></a></p>
      )}
      <a className="member-text-link" href={`${journal.path}#issues`}>巻号一覧を見る <Arrow /></a>
    </section>
  )
}

function SignupPage({ session }) {
  const returnTo = useReturnTo()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [privacyAccepted, setPrivacyAccepted] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!session) trackAnalyticsEvent('signup_view')
  }, [session])

  if (session) {
    return (
      <section className="member-panel">
        <p className="member-kicker">ACCOUNT READY</p>
        <h2>すでにログインしています。</h2>
        <p>選んだ誌面、またはマイライブラリへ進めます。</p>
        <a className="member-button member-button--accent" href={returnTo}>続きを読む <Arrow /></a>
      </section>
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    if (!privacyAccepted) {
      setErrorMessage('プライバシーポリシーを確認してください。')
      return
    }
    if (password.length < 12) {
      setErrorMessage('パスワードは12文字以上で入力してください。')
      return
    }
    if (password !== passwordConfirm) {
      setErrorMessage('確認用パスワードが一致しません。')
      return
    }

    trackAnalyticsEvent('signup_submit')
    const verifyPath = authPath('/account/verify/', returnTo)
    const redirectTo = `${window.location.origin}${verifyPath}`
    await runAuthAction({
      action: 'signup',
      setSubmitting,
      setErrorMessage,
      request: () => supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: redirectTo },
      }),
      onSuccess: ({ data }) => {
        setPassword('')
        setPasswordConfirm('')
        if (data.session) {
          trackAnalyticsEvent('signup_verify_success')
          window.location.assign(returnTo)
          return
        }
        trackAnalyticsEvent('signup_code_sent')
        storeVerificationEmail(email)
        window.location.assign(verifyPath)
      },
    })
  }

  return (
    <section className="member-panel" aria-labelledby="signup-title">
      <p className="member-kicker">CREATE YOUR ACCOUNT</p>
      <h2 id="signup-title">無料会員登録</h2>
      <p>{getIssueDescription(firstIssue)}</p>
      <p className="member-reassurance">登録無料 / カード情報不要 / 創刊号無料</p>
      <ol className="member-steps" aria-label="会員登録の手順">
        <li className="is-current"><span>1/2</span> 会員情報</li>
        <li><span>2/2</span> メール確認</li>
      </ol>

      <form className="member-form" onSubmit={handleSubmit} noValidate>
        <label>
          <span>メールアドレス</span>
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <div className="member-field">
          <label htmlFor="signup-password">パスワード <small>12文字以上</small></label>
          <div className="member-password-input">
            <input id="signup-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength="12" value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button type="button" className="member-password-toggle" aria-controls="signup-password" aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
              {showPassword ? 'パスワードを隠す' : 'パスワードを表示'}
            </button>
          </div>
        </div>
        <div className="member-field">
          <label htmlFor="signup-password-confirm">パスワード確認</label>
          <div className="member-password-input">
            <input id="signup-password-confirm" type={showPasswordConfirm ? 'text' : 'password'} autoComplete="new-password" minLength="12" value={passwordConfirm} onChange={(event) => setPasswordConfirm(event.target.value)} required />
            <button type="button" className="member-password-toggle" aria-controls="signup-password-confirm" aria-pressed={showPasswordConfirm} onClick={() => setShowPasswordConfirm((visible) => !visible)}>
              {showPasswordConfirm ? '確認用パスワードを隠す' : '確認用パスワードを表示'}
            </button>
          </div>
        </div>
        <label className="member-check">
          <input type="checkbox" checked={privacyAccepted} onChange={(event) => setPrivacyAccepted(event.target.checked)} />
          <span><a href="/privacy/" target="_blank" rel="noreferrer">プライバシーポリシー</a>を確認しました</span>
        </label>
        {errorMessage && <p className="member-message member-message--error" role="alert">{errorMessage}</p>}
        <button className="member-button member-button--accent" type="submit" disabled={submitting}>
          {submitting ? '登録しています…' : '確認メールを受け取る'} {!submitting && <Arrow />}
        </button>
      </form>

      <p className="member-switch"><a href={authPath('/account/verify/', returnTo)} onClick={() => storeVerificationEmail(email)}>確認メールが届かない／6桁コードを入力</a></p>
      <p className="member-switch">登録済みの方は <a href={authPath('/account/login/', returnTo)}>会員ログイン</a></p>
    </section>
  )
}

function LoginPage({ session }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const returnTo = useReturnTo()

  if (session) {
    return (
      <section className="member-panel">
        <p className="member-kicker">SIGNED IN</p>
        <h2>ログイン済みです。</h2>
        <a className="member-button member-button--accent" href={returnTo}>続きを読む <Arrow /></a>
      </section>
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setErrorMessage('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setSubmitting(false)
    if (error) {
      setErrorMessage('メールアドレスまたはパスワードを確認してください。メール確認が済んでいない場合は、確認画面で6桁の認証コードを入力してください。')
      return
    }
    window.location.assign(returnTo)
  }

  return (
    <section className="member-panel" aria-labelledby="login-title">
      <p className="member-kicker">WELCOME BACK</p>
      <h2 id="login-title">会員ログイン</h2>
      <p>登録したメールアドレスとパスワードを入力してください。</p>
      <form className="member-form" onSubmit={handleSubmit}>
        <label>
          <span>メールアドレス</span>
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label>
          <span>パスワード</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </label>
        {errorMessage && <p className="member-message member-message--error" role="alert">{errorMessage}</p>}
        <button className="member-button member-button--accent" type="submit" disabled={submitting}>
          {submitting ? '確認しています…' : 'ログイン'} {!submitting && <Arrow />}
        </button>
      </form>
      <div className="member-switch member-switch--stack">
        <a href={authPath('/account/verify/', returnTo)} onClick={() => storeVerificationEmail(email)}>確認メールが届かない／6桁コードを入力</a>
        <a href="/account/reset-password/">パスワードを忘れた方</a>
        <span>初めての方は <a href={authPath('/account/signup/', returnTo)} onClick={() => trackAnalyticsEvent('signup_cta_click')}>無料会員登録</a></span>
      </div>
    </section>
  )
}

function VerifyPage({ session }) {
  const returnTo = useReturnTo()
  const [email, setEmail] = useState(getVerificationEmail)
  const [otp, setOtp] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [resending, setResending] = useState(false)
  const [resendSeconds, setResendSeconds] = useState(0)
  const [resendMessage, setResendMessage] = useState('')

  useEffect(() => {
    if (resendSeconds <= 0) return undefined
    const timer = window.setTimeout(() => setResendSeconds((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [resendSeconds])

  const handleResend = async () => {
    if (submitting || resending || resendSeconds > 0) return
    setErrorMessage('')
    setResendMessage('')
    const confirmationEmail = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(confirmationEmail)) {
      setErrorMessage('登録に使ったメールアドレスを入力してください。')
      return
    }

    await runAuthAction({
      action: 'resend',
      setSubmitting: setResending,
      setErrorMessage,
      request: async () => {
        const result = await supabase.auth.resend({
          type: 'signup',
          email: confirmationEmail,
          options: { emailRedirectTo: `${window.location.origin}${authPath('/account/verify/', returnTo)}` },
        })
        if (result.error?.status === 429) setResendSeconds(60)
        return result
      },
      onSuccess: () => {
        storeVerificationEmail(confirmationEmail)
        setOtp('')
        setResendSeconds(60)
        setResendMessage('再送を受け付けました。登録がメール確認待ちの場合は、確認メールが届きます。最新のメールに記載されたコードを入力してください。確認済みの方は会員ログインへ進んでください。')
      },
    })
  }

  const handleOtpSubmit = async (event) => {
    event.preventDefault()
    if (submitting || resending) return
    setErrorMessage('')
    setResendMessage('')

    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMessage('認証コードは6桁の数字で入力してください。')
      return
    }

    await runAuthAction({
      action: 'verify',
      setSubmitting,
      setErrorMessage,
      request: () => supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: 'signup',
      }),
      onSuccess: () => {
        clearVerificationEmail()
        trackAnalyticsEvent('signup_verify_success')
        window.location.assign(returnTo)
      },
    })
  }

  return (
    <section className="member-panel" aria-labelledby="verify-title">
      <p className="member-kicker">VERIFY YOUR EMAIL</p>
      <h2 id="verify-title">メール確認</h2>
      {session?.user?.email_confirmed_at ? (
        <>
          <p className="member-message member-message--success">メール確認が完了し、ログインしました。</p>
          <a className="member-button member-button--accent" href={returnTo}>続きを読む <Arrow /></a>
        </>
      ) : (
        <form className="member-form" onSubmit={handleOtpSubmit} noValidate>
          <p>登録メールに記載された6桁の認証コードを入力してください。</p>
          <label>
            <span>メールアドレス</span>
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            <span>6桁の認証コード</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength="6"
              pattern="[0-9]{6}"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              required
            />
          </label>
          {errorMessage && <p className="member-message member-message--error" role="alert">{errorMessage}</p>}
          {resendMessage && <p className="member-message member-message--success" role="status">{resendMessage}</p>}
          <button className="member-button member-button--accent" type="submit" disabled={submitting || resending || !email.trim()}>
            {submitting ? '確認しています…' : '登録を完了する'} {!submitting && <Arrow />}
          </button>
          <section aria-labelledby="verification-help-title">
            <h3 id="verification-help-title">確認メールが届かない場合</h3>
            <p>迷惑メール・プロモーションフォルダと、メールアドレスの入力間違いをご確認ください。携帯メールなどで受信を制限している場合は、no-reply@auth.dustline.jp からのメールを受け取れるよう設定してください。</p>
            <p>登録したメールアドレスを上の欄に入力し、最後の送信から少なくとも60秒あけて再送してください。</p>
            <button className="member-button member-button--outline" type="button" onClick={handleResend} disabled={submitting || resending || resendSeconds > 0}>
              {resending ? '再送しています…' : resendSeconds > 0 ? `再送まであと${resendSeconds}秒` : '確認メールを再送する'}
            </button>
            <p>登録をまだ送信していない方は登録画面へ、メール確認済みの方は <a href={authPath('/account/login/', returnTo)}>会員ログイン</a> へ進んでください。届かない場合は <a href="mailto:contact@dustline.jp">編集部へお問い合わせください</a>。</p>
          </section>
          <a className="member-button member-button--outline" href={authPath('/account/signup/', returnTo)}>登録画面へ戻る</a>
        </form>
      )}
    </section>
  )
}

function ResetPasswordPage({ session, recovering }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [updated, setUpdated] = useState(false)
  const recoveryMode = recovering && isRecoverySession(supabase, session)

  const requestReset = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setErrorMessage('')
    const redirectTo = `${window.location.origin}/account/reset-password/?recovery=1`
    setMessage('')
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
      if (error) throw error
      setMessage('該当するアカウントがある場合、パスワード再設定メールを送信しました。')
    } catch {
      setErrorMessage('再設定メールを送信できませんでした。時間を置いて再度お試しください。')
    } finally {
      setSubmitting(false)
    }
  }

  const updatePassword = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    if (password.length < 12) {
      setErrorMessage('新しいパスワードは12文字以上で入力してください。')
      return
    }
    if (password !== passwordConfirm) {
      setErrorMessage('確認用パスワードが一致しません。')
      return
    }
    setSubmitting(true)
    try {
      await changeRecoveredPassword(supabase, session, password)
      setUpdated(true)
    } catch {
      setErrorMessage('パスワードを更新できませんでした。再設定メールからもう一度お試しください。')
    } finally {
      setPassword('')
      setPasswordConfirm('')
      setSubmitting(false)
    }
  }

  return (
    <section className="member-panel" aria-labelledby="reset-title">
      <p className="member-kicker">RESET PASSWORD</p>
      <h2 id="reset-title">パスワード再設定</h2>
      {updated ? (
        <p className="member-message member-message--success" role="status">パスワードを更新しました。</p>
      ) : recoveryMode ? (
        <form className="member-form" onSubmit={updatePassword}>
          <label>
            <span>新しいパスワード <small>12文字以上</small></span>
            <input type="password" autoComplete="new-password" minLength="12" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          <label>
            <span>新しいパスワード確認</span>
            <input type="password" autoComplete="new-password" minLength="12" value={passwordConfirm} onChange={(event) => setPasswordConfirm(event.target.value)} required />
          </label>
          {errorMessage && <p className="member-message member-message--error" role="alert">{errorMessage}</p>}
          {message && <p className="member-message member-message--success" role="status">{message}</p>}
          <button className="member-button member-button--accent" type="submit" disabled={submitting}>{submitting ? '更新しています…' : 'パスワードを更新する'}</button>
        </form>
      ) : (
        <form className="member-form" onSubmit={requestReset}>
          {isRecoveryPage(window.location) && !message && !submitting && <p>リンクを確認できませんでした。再設定メールをもう一度お取り寄せください。</p>}
          <p>登録したメールアドレスへ再設定リンクを送信します。</p>
          <label>
            <span>メールアドレス</span>
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          {errorMessage && <p className="member-message member-message--error" role="alert">{errorMessage}</p>}
          {message && <p className="member-message member-message--success" role="status">{message}</p>}
          <button className="member-button member-button--accent" type="submit" disabled={submitting}>{submitting ? '送信しています…' : '再設定メールを送る'}</button>
        </form>
      )}
      <p className="member-switch"><a href="/account/login/">ログイン画面へ戻る</a></p>
    </section>
  )
}

function LibraryPage({ session, assetPath }) {
  const [signingOut, setSigningOut] = useState(false)
  const [purchased, setPurchased] = useState([])
  const [purchaseError, setPurchaseError] = useState(false)
  useEffect(() => {
    setPurchased([])
    setPurchaseError(false)
    if (!session?.user?.id || !supabase) return undefined
    let active = true
    loadPurchasedIssues(supabase,session.user.id).then(data => { if (active) { setPurchased(data); setPurchaseError(false) } }).catch(() => { if (active) setPurchaseError(true) })
    return () => { active=false }
  },[session?.user?.id])
  if (!session) return <AuthRequired returnPath="/library/" />

  const signOut = async () => {
    setSigningOut(true)
    await supabase.auth.signOut()
    window.location.assign('/account/login/')
  }

  return (
    <section className="member-library" aria-labelledby="library-title">
      <header className="member-library__header">
        <div>
          <p className="member-kicker">MEMBER LIBRARY</p>
          <h2 id="library-title">MY LIBRARY</h2>
          <p>{session.user.email}</p>
          <a className="member-text-link" href={`${journal.path}#issues`}>巻号一覧・収録内容を見る</a>
        </div>
        <div className="library-settings">
          <a href={membershipPath}>メール配信設定・退会</a>
          <button className="member-signout" type="button" onClick={signOut} disabled={signingOut}>{signingOut ? 'ログアウト中…' : 'ログアウト'}</button>
        </div>
      </header>
      {purchaseError && <p role="alert">購入した号を確認できませんでした。時間を置いてこのページを開き直してください。</p>}
      {[...issues,...purchased.filter(p => !issues.some(i => i.slug === p.slug))].map((issue) => (
        <article className="member-issue-card" key={issue.slug}>
          <figure>
            {issue.coverImage ? <img src={assetPath(issue.coverImage)} alt={`${issue.title}の表紙`} /> : <div className="member-paid-cover"><strong>DUST LINE</strong><span>{issue.issueNumber}</span></div>}
          </figure>
          <div className="member-issue-card__copy">
            <p className="member-kicker">{issue.issueNumber} / {issue.publicationStatus === 'published' ? '公開中' : issue.statusLabel}</p>
            <h3>{issue.title}</h3>
            <dl>
              <div><dt>{getIssueDateLabel(issue)}</dt><dd><time dateTime={issue.releaseDate}>{issue.releaseDateLabel}</time></dd></div>
              <div><dt>価格</dt><dd>{issue.priceLabel}</dd></div>
              <div><dt>閲覧</dt><dd>{issue.accessLabel}</dd></div>
            </dl>
            <p>{getIssueDescription(issue)}</p>
            {canReadIssue(issue)
              ? <a className="member-button member-button--accent" href={issue.readerPath}>{getIssueReadLabel(issue)} <Arrow /></a>
              : <p>本文の公開準備中です。</p>}
          </div>
        </article>
      ))}
    </section>
  )
}

function IssueNotFound() {
  return (
    <section className="member-panel" aria-labelledby="issue-not-found">
      <p className="member-kicker">ISSUE NOT FOUND</p>
      <h2 id="issue-not-found">この号は見つかりませんでした。</h2>
      <p>巻号一覧から、お探しの号を選んでください。</p>
      <a className="member-button member-button--accent" href={`${journal.path}#issues`}>巻号一覧へ <Arrow /></a>
    </section>
  )
}

const readerMessages = {
  AUTH_REQUIRED: 'ログインの有効期限が切れているか、会員情報を確認できませんでした。',
  EMAIL_UNCONFIRMED: 'メールアドレスの確認を完了してから、誌面を開いてください。',
  NO_ACCESS: 'この号の閲覧権限がないか、誌面の配信準備中です。',
  NOT_READY: 'この号の本文は公開準備中です。',
  UNAVAILABLE: '誌面を読み込めませんでした。時間を置いて再読み込みしてください。',
}

function IssueReaderPage({ session, issue }) {
  const [readerSource, setReaderSource] = useState(null)
  const readerRequest = useRef(null)
  const [readerLoading, setReaderLoading] = useState(true)
  const [readerError, setReaderError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [openingPdf, setOpeningPdf] = useState(false)

  useEffect(() => {
    if (!session?.user?.id || !canReadIssue(issue)) return undefined
    const controller = new AbortController()
    const { signal } = controller
    readerRequest.current = controller
    setReaderSource(null)
    setOpeningPdf(false)
    setReaderLoading(true)
    setReaderError('')
    loadIssuePdf(supabase, issue, { signal })
      .then((source) => { if (!signal.aborted) setReaderSource(source) })
      .catch((error) => { if (!signal.aborted) setReaderError(Object.hasOwn(readerMessages, error?.code) ? error.code : 'UNAVAILABLE') })
      .finally(() => { if (!signal.aborted) setReaderLoading(false) })
    return () => { controller.abort() }
  }, [session?.user?.id, issue, attempt])

  if (!issue) return <IssueNotFound />
  if (!canReadIssue(issue)) return (
    <section className="member-panel">
      <h2>{issue.title}</h2>
      <p>本文の公開準備中です。</p>
      <a className="member-text-link" href={`${journal.path}#issues`}>巻号一覧へ <Arrow /></a>
    </section>
  )
  if (!session) return <AuthRequired returnPath={issue.readerPath} issue={issue} />

  const editionLabel = getIssueEditionLabel(issue)
  const loginAgain = async () => {
    await supabase.auth.signOut({ scope: 'local' })
    window.location.assign(authPath('/account/login/', issue.readerPath))
  }
  const openPdf = async () => {
    const { signal } = readerRequest.current
    setOpeningPdf(true)
    setReaderError('')
    try {
      // Reauthorize every click. Keep the Bearer token out of PDF links.
      const source = await loadIssuePdf(supabase, issue, { signal })
      if (signal.aborted) return
      if (source instanceof Blob) {
        downloadIssuePdf(source, issue.slug)
      } else {
        window.location.assign(source)
      }
    } catch (error) {
      if (!signal.aborted) setReaderError(Object.hasOwn(readerMessages, error?.code) ? error.code : 'UNAVAILABLE')
    } finally {
      if (!signal.aborted) setOpeningPdf(false)
    }
  }
  return (
    <section className="member-reader" aria-labelledby="reader-title">
      <header className="member-reader__header">
        <div>
          <p className="member-kicker">{issue.issueNumber} / {editionLabel}</p>
          <h2 id="reader-title">{issue.title}</h2>
          <p>{getIssueDescription(issue)}</p>
        </div>
        <a className="member-button member-button--outline" href="/library/">ライブラリへ戻る</a>
      </header>
      {issue.publicationStatus !== 'published' && (
        <div className="member-reader__notice" role="note">
          <strong>{editionLabel}</strong>
          <span>本誌の公開予定は{issue.releaseDateLabel}です。</span>
        </div>
      )}
      {readerLoading && <LoadingPanel />}
      {readerError && (
        <div className="member-message member-message--error" role="alert">
          <p>{readerMessages[readerError]}</p>
          {readerError === 'AUTH_REQUIRED' && <button className="member-button member-button--outline" onClick={loginAgain}>ログインし直す</button>}
          {readerError === 'EMAIL_UNCONFIRMED' && <a className="member-button member-button--outline" href={authPath('/account/verify/', issue.readerPath)}>メール確認へ</a>}
          {readerError === 'NO_ACCESS' && <a className="member-text-link" href={`${journal.path}#issues`}>号の案内を確認する</a>}
        </div>
      )}
      {readerSource && !readerLoading && (
        <>
          <p className="member-reader__help">見開きでは、紙の誌面と同じように右から左へ読み進められます。</p>
          <PdfMagazineViewer source={readerSource} title={`${issue.title} ${editionLabel}`} />
          <details className="member-reader__fallback">
            <summary>{readerSource instanceof Blob ? 'PDFを保存する' : 'PDFファイルで読む場合'}</summary>
            <p>Xなどのアプリ内ブラウザーでは、PDFのサイズ制限によりプレビューできない場合があります。上の誌面では、このままページ送り・拡大ができます。</p>
            <p>PDFファイルで読みたい場合は、アプリのメニューからSafariまたはChromeでこのページを開いてください。</p>
            <button className="member-button member-button--outline" type="button" disabled={openingPdf} onClick={openPdf}>
              {openingPdf ? 'PDFを準備しています…' : readerSource instanceof Blob ? 'PDFをダウンロード' : 'PDFファイルを開く'}
            </button>
          </details>
        </>
      )}
      {!readerLoading && (
        <div className="member-reader__reload">
          <button className="member-button member-button--outline" type="button" onClick={() => setAttempt((value) => value + 1)}>誌面を再読み込み</button>
          <p>時間を置いて開けなくなった場合も、ここから再読み込みできます。</p>
        </div>
      )}
    </section>
  )
}

export default function MemberPage({ view, assetPath, issueSlug }) {
  const settings = view === 'library' && new URLSearchParams(window.location.search).get('settings') === 'membership'
  const staticIssue = view === 'issue' ? getIssue(issueSlug) : null
  const [paidIssue, setPaidIssue] = useState(null)
  const [paidIssueLoading, setPaidIssueLoading] = useState(view === 'issue' && !staticIssue && Boolean(supabase))
  const issue = staticIssue ?? (paidIssue?.slug === issueSlug ? paidIssue : null)
  const { session, loading, recovering } = useAuthSession()

  useEffect(() => {
    if (view !== 'issue' || staticIssue || !supabase) return undefined
    let active=true
    setPaidIssueLoading(true)
    loadPaidIssueMetadata(supabase,issueSlug).then(data => { if(active) setPaidIssue(data) }).catch(() => { if(active) setPaidIssue(null) }).finally(() => { if(active) setPaidIssueLoading(false) })
    return () => { active=false }
  },[view,staticIssue,issueSlug,session?.user?.id])

  useEffect(() => {
    const previousTitle = document.title
    document.title = view === 'issue'
      ? (issue ? `${issue.title}｜会員閲覧` : '号が見つかりません｜DUST LINE')
      : settings ? 'メール配信設定・退会｜DUST LINE' : (pageTitles[view] ?? '会員ページ｜DUST LINE')
    window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [view, issue, settings])

  let content
  if (paidIssueLoading) content = <LoadingPanel />
  else if (view === 'issue' && !issue) content = <IssueNotFound />
  else if (!isSupabaseConfigured) content = <SetupNotice />
  else if (loading) content = <LoadingPanel />
  else if (supabase?.AccessPage && ['signup','login','verify','reset'].includes(view)) {
    const AccessPage = supabase.AccessPage
    content = <AccessPage view={view} session={session} />
  }
  else if (view === 'signup') content = <SignupPage session={session} />
  else if (view === 'login') content = <LoginPage session={session} />
  else if (view === 'verify') content = <VerifyPage session={session} />
  else if (view === 'reset') content = <ResetPasswordPage session={session} recovering={recovering} />
  else if (settings) content = <MembershipSettings key={session?.user?.id} client={supabase} user={session?.user} />
  else if (view === 'library') content = <LibraryPage session={session} assetPath={assetPath} />
  else content = <IssueReaderPage key={`${session?.user?.id}/${issue?.slug}`} session={session} issue={issue} />

  const compactHero = ['signup', 'login', 'verify', 'reset', 'library'].includes(view)

  return (
    <main className="member-page" id="main">
      <header className={`member-hero${compactHero ? ' member-hero--compact' : ''}`}>
        <div className="member-hero__texture" aria-hidden="true" />
        <div className="member-hero__copy">
          <p>DUST LINE / DIGITAL READER</p>
          <h1>READ BEYOND<br /><span>THE PAVEMENT.</span></h1>
        </div>
        <div className="member-hero__index" aria-hidden="true"><span>DL</span><span>{issue?.issueNumber.replace('ISSUE ', '') ?? 'ALL'}</span><span>WEB</span></div>
      </header>
      <div className="member-page__body">{content}</div>
    </main>
  )
}
