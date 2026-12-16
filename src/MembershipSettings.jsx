import { useEffect, useRef, useState } from 'react'
import { authPath, membershipPath } from './lib/member-navigation'
import { loadMembership, notificationsOff, requestWithdrawal, savePreferences } from './lib/membership'

const helpPath = '/contact/?topic=membership'
const help = <a href={helpPath}>編集部に問い合わせる</a>

export default function MembershipSettings({ client, user }) {
  const id = user?.id
  const [account, setAccount] = useState(null)
  const [prefs, setPrefs] = useState(null)
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const lock = useRef(false)
  const receipt = useRef(null)

  useEffect(() => {
    if (!id) return
    let active = true
    loadMembership(client, id).then(data => {
      if (!active) return
      setAccount(data)
      setPrefs(data.preferences)
    }).catch(() => {
      if (active) setError('会員情報を読み込めませんでした。ページを開き直してください。')
    })
    return () => { active = false }
  }, [client, id])

  useEffect(() => {
    if (account?.request && accepted) receipt.current?.focus()
  }, [account?.request, accepted])

  async function run(action) {
    if (lock.current || !account || (action === 'withdraw' && (!accepted || account.request))) return
    lock.current = true
    setBusy(action)
    setSaved('')
    setError('')
    try {
      if (action === 'withdraw') {
        setAccount(await requestWithdrawal(client, id))
      } else {
        const data = await savePreferences(client, id, action === 'stop' ? notificationsOff : prefs)
        setAccount({ ...account, preferences: data })
        setPrefs(data)
        setSaved(data.notify_new_issues || data.notify_events ? 'メール配信設定を保存しました。' : '新刊・イベントの案内メールを停止しました。')
      }
    } catch {
      setError(action === 'withdraw'
        ? '退会申請の受付を確認できませんでした。ページを開き直して申請状況をご確認ください。'
        : '配信設定の保存を確認できませんでした。ページを開き直してご確認ください。')
    } finally {
      lock.current = false
      setBusy('')
    }
  }

  function changePreference(event) {
    setPrefs({ ...prefs, [event.target.name]: event.target.checked })
    setSaved('')
    setError('')
  }

  const stopped = account?.preferences?.notify_events === false && account.preferences.notify_new_issues === false
  return (
    <section className="member-panel membership" aria-labelledby="membership-heading">
      <h2 id="membership-heading">メール配信設定・退会</h2>
      {!id ? (
        <>
          <p>ログインすると、案内メールの配信設定や退会の申請ができます。</p>
          <a className="member-button member-button--accent" href={authPath('/account/login/', membershipPath)}>ログインして手続きする</a>
          <p><a href={helpPath}>ログインできない方のご相談はこちら</a></p>
        </>
      ) : (
        <>
          <p className="membership__email">{user.email}</p>
          {!account && !error && <p role="status">設定を読み込んでいます…</p>}
          {account?.request ? (
            <div className="membership__section">
              <h3 tabIndex={-1} ref={receipt}>退会申請を受け付けました</h3>
              <p>編集部で手続きが完了したら、登録メールアドレスにお知らせします。再申請は不要です。</p>
              {stopped ? <p>新刊・イベントの案内メールは停止済みです。</p> : (
                <>
                  <p>案内メールの停止を確認できませんでした。</p>
                  <button className="member-button member-button--outline" disabled={!!busy} onClick={() => run('stop')}>案内メールを停止する</button>
                </>
              )}
              {account.notified === false && <p role="alert">申請は保存されましたが、編集部への通知を確認できませんでした。</p>}
              <p>{help}</p>
            </div>
          ) : account && (
            <>
              <div className="membership__section">
                <h3>案内メール</h3>
                <p>配信を停止しても、購入した号は引き続き読めます。</p>
                {prefs ? (
                  <form onSubmit={event => { event.preventDefault(); run('save') }}>
                    <div className="membership__checks">
                      <label className="member-check"><input type="checkbox" name="notify_new_issues" checked={prefs.notify_new_issues} onChange={changePreference} disabled={!!busy} />新刊のお知らせ</label>
                      <label className="member-check"><input type="checkbox" name="notify_events" checked={prefs.notify_events} onChange={changePreference} disabled={!!busy} />イベントのご案内</label>
                    </div>
                    <div className="member-actions">
                      <button className="member-button member-button--outline" disabled={!!busy} type="submit">{busy === 'save' ? '保存中…' : '設定を保存'}</button>
                      {!stopped && <button className="member-signout" disabled={!!busy} type="button" onClick={() => run('stop')}>{busy === 'stop' ? '停止中…' : '案内メールをすべて停止'}</button>}
                    </div>
                    <p role="status">{saved || (stopped ? '案内メールは停止中です。' : '')}</p>
                  </form>
                ) : <p>配信設定が見つかりません。{help}</p>}
              </div>
              <form className="membership__section" onSubmit={event => { event.preventDefault(); run('withdraw') }}>
                <h3>退会（会員登録の解約）</h3>
                <p>申請後、編集部が退会手続きを行います。退会が完了するとマイライブラリを利用できなくなり、購入済みの号も読めなくなります。</p>
                <p>会員登録は無料で、自動更新や継続課金はありません。購入の取り消しや返金については<a href="/refund-policy/">返金・キャンセルポリシー</a>をご覧ください。</p>
                <label className="member-check"><input type="checkbox" required checked={accepted} onChange={event => setAccepted(event.target.checked)} disabled={!!busy} />退会後は購入済みの号も読めなくなることを確認しました。</label>
                <button className="member-button" type="submit" disabled={!!busy || !accepted}>{busy === 'withdraw' ? '申請中…' : '退会を申請する'}</button>
              </form>
            </>
          )}
          {error && <p className="member-message member-message--error" role="alert">{error} <a href={membershipPath}>開き直す</a> ／ {help}</p>}
          <a href="/library/">マイライブラリに戻る</a>
        </>
      )}
    </section>
  )
}
