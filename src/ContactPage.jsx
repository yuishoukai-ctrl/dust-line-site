import { trackAnalyticsEvent } from './lib/analytics'
import { useRef, useState } from 'react'
import { underGuardLaunch } from './djebel-under-guard'
import { contactEndpoint, contactLimits, contactRecipient, contactTopics, isContactTopic } from './lib/contact'
import './contact.css'
import { membershipPath } from './lib/member-navigation'

export default function ContactPage({ privacyPath }) {
  const params = new URLSearchParams(window.location.search)
  const requestedTopic = params.get('topic')
  const printInquiry = requestedTopic === 'magazine' && params.get('service') === 'print'
  const stockistInquiry = requestedTopic === 'magazine' && params.get('service') === 'stockist'
  const [topic, setTopic] = useState(isContactTopic(requestedTopic) ? requestedTopic : '')
  const underGuardInquiry = requestedTopic === 'parts' && params.get('product') === underGuardLaunch.slug
  const paintInquiry = requestedTopic === 'parts' && !underGuardInquiry && params.get('service') === 'paint'
  const developmentInquiry = requestedTopic === 'parts' && !underGuardInquiry && params.get('service') === 'development'
  const photoNote = '部品の写真は、当店からのメールに返信する際に添付してください。'
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const submitting = useRef(false)

  async function submit(event) {
    event.preventDefault()
    if (submitting.current) return
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form))
    submitting.current = true
    setStatus('sending')
    setError('')
    try {
      const response = await fetch(contactEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(15000),
      })
      const result = await response.json()
      if (response.ok && result.ok === true) {
        setStatus('sent')
        if (topic === 'parts' && paintInquiry) trackAnalyticsEvent('paint_quote_sent')
        if (topic === 'magazine' && stockistInquiry) trackAnalyticsEvent('stockist_inquiry_sent')
        if (topic === 'advertising') trackAnalyticsEvent('ad_inquiry_sent')
        if (topic === 'magazine' && printInquiry) trackAnalyticsEvent('print_inquiry_sent')
      } else {
        setStatus('idle')
        setError(response.status === 429
          ? '送信回数が上限に達しました。少し時間をおいてからお試しください。'
          : response.status === 400
            ? '返信先メールアドレスとお問い合わせ内容を確認してください。'
            : '送信できませんでした。時間をおいて再度お試しください。')
      }
    } catch {
      setStatus('idle')
      setError('送信結果を確認できませんでした。通信状況をご確認ください。')
    } finally {
      submitting.current = false
    }
  }

  return (
    <main className="contact-page" id="main">
      <div className="contact-page__inner">
        <header className="contact-page__header">
          <h1>お問い合わせ</h1>
          <p>{topic === 'membership'
            ? (status === 'sent' ? '会員登録の解約・メール配信停止のご相談' : 'ログインできない方は、登録メールアドレスとご希望の手続きをお知らせください。パスワードや認証コードは不要です。')
            : printInquiry && topic === 'magazine'
            ? 'DUST LINEの紙版について、ご希望の号と冊数をお知らせください。編集部から在庫と入手方法をご案内します。'
            : stockistInquiry && topic === 'magazine'
            ? '第3号の紙版取扱いと、取扱店向けの製品・塗装の業販についてご相談いただけます。希望冊数は未定でも構いません。'
            : underGuardInquiry
            ? 'ジェベル250用アンダーガードの予約・適合についてご相談いただけます。'
            : paintInquiry ? '塗装のお見積もりを承ります。' + (status === 'sent' ? '' : photoNote)
            : developmentInquiry && topic === 'parts' ? 'ガードファクトリーへの開発リクエストを受け付けています。'
            : '雑誌の購入・閲覧、広告、パーツや塗装についてご相談いただけます。'}</p>
          {status !== 'sent' && (!topic || topic === 'membership') && (
            <p><a href={membershipPath}>マイライブラリでメール配信を停止・退会を申請する</a></p>
          )}
        </header>
        {status === 'sent' ? (
          <div className="contact-page__receipt" role="status">
            <h2>お問い合わせを受け付けました</h2>
            <p>ご入力いただいたメールアドレスに返信します。</p>
            {paintInquiry && topic === 'parts' && <p>{photoNote}</p>}
          </div>
        ) : (
          <form className="contact-form" action={contactEndpoint} method="post" onSubmit={submit} aria-busy={status === 'sending'}>
            <label>
              <span>お問い合わせの種類</span>
              <select name="topic" required value={topic} onChange={event => setTopic(event.target.value)}>
                <option value="" disabled>選択してください</option>
                {Object.entries(contactTopics).map(([value, label]) => <option key={value} value={value}>{printInquiry && value === 'magazine' ? '紙版の購入相談' : stockistInquiry && value === 'magazine' ? '紙版の取扱い' : label}</option>)}
              </select>
            </label>
            <label>
              <span>返信先メールアドレス</span>
              <input name="email" type="email" autoComplete="email" maxLength={contactLimits.email} required />
            </label>
            <label>
              <span>お名前・会社名 <small>任意</small></span>
              <input name="name" type="text" autoComplete="name" maxLength={contactLimits.name} />
            </label>
            <label>
              <span>お問い合わせ内容</span>
              <textarea
                name="message"
                rows={7}
                maxLength={contactLimits.message}
                defaultValue={printInquiry
                  ? 'DUST LINE 紙版の購入について\n希望号　\n希望冊数　\nご質問　'
                  : stockistInquiry
                  ? 'DUST LINE 第3号　紙版取扱いの相談\n店舗名　\n所在地（市区町村まで）　\n業種　\n希望冊数（未定可）　\nGUARD FACTORY製品の仕入れ（任意・車種と製品名）　\n塗装の業販（任意・部品名と希望の仕上げ）　\nご質問・ご希望　'
                  : underGuardInquiry
                  ? 'ジェベル250用アンダーガードの予約相談\n車両の型式：\n希望数量：'
                  : developmentInquiry ? 'ガードファクトリーへの開発リクエスト\n車種・年式：\nどんな場面で困ったか：\n欲しいパーツ：'
                  : paintInquiry ? '塗装の見積もり相談\n車種：\n部品名・点数：\n材質・状態：\n希望色・仕上げ：\n希望納期：' : undefined}
                required
              />
            </label>
            <div hidden aria-hidden="true">
              <label>ウェブサイト<input name="website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <p className="contact-form__privacy">入力内容はお問い合わせへの回答に使用します。 <a href={privacyPath}>プライバシーポリシー</a></p>
            {error && <p className="contact-form__error" role="alert">{error}</p>}
            <button className="button button--accent contact-form__submit" type="submit" disabled={status === 'sending'}>
              {status === 'sending' ? '送信中…' : '送信する'}
            </button>
          </form>
        )}
        <p className="contact-page__email">メールでもご連絡いただけます。 <a href={'mailto:' + contactRecipient}>{contactRecipient}</a></p>
      </div>
    </main>
  )
}
