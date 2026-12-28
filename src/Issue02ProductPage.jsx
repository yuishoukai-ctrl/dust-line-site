import { useEffect, useState } from 'react'
import { trackAnalyticsEvent } from './lib/analytics'
import './issue-product.css'
import IssueCheckout, { issuePaymentsEnabled } from './IssueCheckout'
import { supabase } from './lib/supabaseClient'
import { isIssue02OnSale } from './lib/issue-checkout'
import { authPath } from './lib/member-navigation'
import { issue02Announcement } from './member-content'

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  )
}

function FeaturePhoto({ src, alt }) {
  return (
    <img
      className="issue-product__feature-photo"
      src={src}
      alt={alt}
      width="1200"
      height="800"
      loading="lazy"
      decoding="async"
    />
  )
}

const purchaseSteps = [
  {
    number: '01',
    title: '無料会員登録',
    copy: '購入と閲覧には、DUST LINE会員アカウントとメールアドレスの確認が必要です。',
  },
  {
    number: '02',
    title: '商品内容を確認して購入',
    copy: '対象号・税込価格・提供条件を確認し、Stripeの決済画面でお支払いください。',
  },
  {
    number: '03',
    title: 'マイライブラリで閲覧',
    copy: '購入したアカウントで第2号を開き、ブラウザで読むか、PDFを端末に保存できます。',
  },
]

export default function Issue02ProductPage({
  assetPath,
  signupPath = '/account/signup/',
  magazinePath = '/offroad-bike-magazine/',
  hotelAzPath = '/shops/hotel-az/',
  commercialDisclosurePath = '/commercial-disclosure/',
  refundPolicyPath = '/refund-policy/',
  digitalDeliveryPath = '/digital-delivery/',
  contactUrl = '/contact/?topic=magazine',
}) {
  const [saleStatus, setSaleStatus] = useState('checking')
  const saleOpen = saleStatus === 'open'
  useEffect(() => {
    if (!issuePaymentsEnabled || !supabase) {
      setSaleStatus(issuePaymentsEnabled ? 'unavailable' : 'closed')
      return undefined
    }
    let active = true
    let pending = false
    const refresh = async () => {
      if (!active || pending || document.hidden) return
      pending = true
      try {
        const open = await isIssue02OnSale(supabase)
        if (active) setSaleStatus(open === true ? 'open' : 'closed')
      } catch {
        if (active) setSaleStatus('unavailable')
      } finally {
        pending = false
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 30_000)
    const atRelease = Date.parse('2026-12-25T00:00:00+09:00') - Date.now()
    const launchTimer = atRelease > 0 && atRelease < 2_147_483_647 ? window.setTimeout(refresh, atRelease + 1000) : null
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      window.clearInterval(timer)
      window.clearTimeout(launchTimer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  const productSignupPath = authPath(signupPath, '/magazine/issue-02/')
  useEffect(() => {
    const previousTitle = document.title
    document.title = issue02Announcement.pageTitle
    if (!window.location.hash) window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [])

  return (
    <main className="issue-product" id="main">
      <section className="issue-product__hero" aria-labelledby="issue-02-title">
        <figure className="issue-product__cover reveal">
          <img
            src={assetPath('magazine/issue-02/issue-02-cover-960.webp')}
            srcSet={`${assetPath('magazine/issue-02/issue-02-cover-480.webp')} 480w, ${assetPath('magazine/issue-02/issue-02-cover-960.webp')} 960w, ${assetPath('magazine/issue-02/issue-02-cover-1415.webp')} 1415w`}
            sizes="(max-width: 780px) 64vw, 500px"
            width="1415"
            height="2001"
            alt="DUST LINE第2号の表紙。decheeeeさんとDUCATI DesertX、ユーラシア大陸横断の見出し"
            fetchPriority="high"
          />
          <figcaption>表紙写真：decheeee</figcaption>
        </figure>

        <div className="issue-product__summary reveal">
          <div className="issue-product__status"><span aria-hidden="true" />第2号 {saleOpen && '発売中'}</div>
          <p className="issue-product__eyebrow">電子版 全122ページ　{issue02Announcement.priceLabel}（税込）</p>
          <h1 id="issue-02-title">DUST LINE <span>ISSUE 02</span></h1>
          <p className="issue-product__lead">
            decheeeeさんとDUCATI DesertXでたどる、ユーラシア大陸横断。
            日本・韓国・ロシア・モンゴルの旅に加え、みちのくアドベンチャーラリーや「国を護るオートバイ」などを収録。
          </p>
          <div className="issue-product__shortcuts">
            <a className="issue-product__contents-link" href="#issue-02-contents">目次を見る <Arrow /></a>
            <a className="issue-product__contents-link" href="/magazine/print/">紙版の入手方法 <Arrow /></a>
            {saleOpen
              ? <a className="issue-product__contents-link" href="#issue-02-purchase">購入・閲覧へ <Arrow /></a>
              : <a className="issue-product__contents-link" href={productSignupPath} onClick={() => trackAnalyticsEvent('signup_cta_click')}>無料会員登録 <Arrow /></a>}
          </div>

          <dl className="issue-product__facts">
            <div><dt>販売価格</dt><dd><strong>{issue02Announcement.priceLabel}</strong><span>税込・日本円</span></dd></div>
            <div><dt>販売方式</dt><dd>各号単品<span>自動更新なし</span></dd></div>
            <div><dt>発売日</dt><dd><time dateTime={issue02Announcement.releaseDate}>{issue02Announcement.releaseDateLabel}</time></dd></div>
            <div><dt>提供形式</dt><dd>デジタル雑誌<span>ブラウザ閲覧・PDF保存</span></dd></div>
          </dl>

          <div className="issue-product__actions" id="issue-02-purchase">
            <IssueCheckout saleOpen={saleOpen} saleStatus={saleStatus} />
          </div>
          {saleOpen && <p className="issue-product__purchase-note">
            購入済みの方は<a href="/library/">マイライブラリ</a>から第2号を開けます。
          </p>}
        </div>
      </section>

      <section className="issue-product__editorial" id="issue-02-contents" aria-labelledby="issue-02-editorial-title">
        <div className="issue-product__section-label reveal"><span>01</span><span>IN THIS ISSUE</span></div>
        <header className="issue-product__preview-heading reveal">
          <p className="issue-product__kicker">TRAVEL / MACHINE / COLUMN / STAY</p>
          <h2 id="issue-02-editorial-title">旅と、走りと、挑戦と。</h2>
          <p>第2号の主な収録記事をご紹介します。</p>
        </header>
        <div className="issue-product__features">
          <article className="reveal">
            <FeaturePhoto
              src={assetPath('michinoku-rally/03-1300.webp')}
              alt="みちのくアドベンチャーラリーの会場に並ぶバイク"
            />
            <p className="issue-product__kicker">FIELD REPORT / MICHINOKU</p>
            <h3>みちのくアドベンチャーラリー</h3>
            <p className="issue-product__feature-meta">編集部3人が語る、ダート天国みちのく。</p>
            <p>準備から岩手県八幡平市のダート、パンク対応、タイムアウト後の帰路まで。村松・小池・石川の振り返り対談を、実走写真とともにお届けします。</p>
            <p className="issue-product__feature-credit">文：村松 / 撮影：石川</p>
            <a className="issue-product__feature-link" href="/articles/michinoku-adventure-rally/">Web版を読む <Arrow /></a>
          </article>
          <article className="reveal">
            <FeaturePhoto
              src={assetPath('magazine/issue-02/desertx-eurasia.webp')}
              alt="広い荒野で足を止めたdecheeeeさんとDUCATI DesertX"
            />
            <p className="issue-product__kicker">TRAVEL / decheeee</p>
            <h3>ユーラシアへ。</h3>
            <p className="issue-product__feature-meta">日本・韓国・ロシア・モンゴル</p>
            <p>DUCATI DesertXで日本を出発し、韓国、ロシアを経てモンゴルのゴビ砂漠へ。decheeeeさんの原文と、大きな実写でたどる旅の記録です。</p>
            <p className="issue-product__feature-credit">文・写真：decheeee <a href="https://x.com/decheeee_adv" target="_blank" rel="noopener noreferrer">@decheeee_adv ↗</a></p>
            <p className="issue-product__feature-note">ゴビ砂漠からノルウェー・ノールカップへの続きは、第3号に掲載予定です。</p>
          </article>
          <article className="reveal">
            <FeaturePhoto
              src={assetPath('magazine/issue-02/husaberg-fs650e.webp')}
              alt="ガレージに停まる青と黄色のフサベル FS650E"
            />
            <p className="issue-product__kicker">MACHINE / OWNER IMPRESSION</p>
            <h3>フサベル FS650E</h3>
            <p className="issue-product__feature-meta">伝説級のモタード。</p>
            <p>2005年頃のFS650Eと過ごした記憶。強烈な走り、ブレーキの感触、熱との付き合い、整備まで。所有して走らせた実感を振り返ります。</p>
          </article>
          <article className="reveal">
            <FeaturePhoto
              src={assetPath('magazine/issue-02/bonsaimoto-taizhou.webp')}
              alt="中国・台州で臨時免許の手続きに訪れた施設"
            />
            <p className="issue-product__kicker">BONSAIMOTO / COLUMN 02</p>
            <h3>「前例がない」なら、<br />作ってしまえ！</h3>
            <p className="issue-product__feature-meta">中国でバイクの臨時免許取得に挑む。</p>
            <p>BONSAIMOTO代表・多川さんが、中国・台州で挑んだ臨時免許取得。現地の写真とともに、手続きの壁を越えていく体験をお届けします。</p>
            <p className="issue-product__feature-credit">文：多川 / 写真提供：BONSAIMOTO</p>
          </article>
          <article className="reveal">
            <FeaturePhoto
              src={assetPath('shops/hotel-az/wajiro-1280.webp')}
              alt="HOTEL AZ 福岡和白店の外観"
            />
            <p className="issue-product__kicker">STAY / HOTEL AZ</p>
            <h3>旅の拠点に、HOTEL AZ。</h3>
            <p className="issue-product__feature-meta">5ページで紹介する、旅を支えるホテル。</p>
            <p>客室、朝食やレストラン、料金条件と各地の店舗。提供写真と日本地図でホテルの特徴を紹介し、公式サイトへアクセスできるQRコードも掲載します。</p>
            <a className="issue-product__feature-link" href={hotelAzPath}>HOTEL AZのWeb紹介を読む <Arrow /></a>
          </article>
          <article className="reveal" id="issue-02-jsdf">
            <FeaturePhoto
              src={assetPath('magazine/issue-02/jsdf-klx250.webp')}
              alt="取材時に撮影した陸上自衛隊のKLX250の全景"
            />
            <p className="issue-product__kicker">INTERVIEW / JSDF MOTORCYCLES</p>
            <h3>国を護るオートバイ</h3>
            <p className="issue-product__feature-meta">陸上自衛隊・駒門駐屯地で取材。</p>
            <p>隊員が普段使うKLX250を撮影し、日頃の車両点検や安全への意識、不整地を走る技術について聞きました。</p>
            <p className="issue-product__feature-credit">撮影：石川大貴</p>
          </article>
        </div>
        <p className="issue-product__preview-note">ショップ紹介　<a href="/shops/motorrad-shizuoka/">モトラッド静岡の店内と試乗のご案内を読む →</a></p>
      </section>

      <section className="issue-product__delivery" aria-labelledby="issue-02-delivery-title">
        <header className="issue-product__delivery-header reveal">
          <div className="issue-product__section-label issue-product__section-label--light"><span>02</span><span>BUY & READ</span></div>
          <h2 id="issue-02-delivery-title">電子版の購入と閲覧。</h2>
        </header>
        <ol className="issue-product__steps">
          {purchaseSteps.map((step) => (
            <li className="reveal" key={step.number}>
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="issue-product__terms" aria-labelledby="issue-02-terms-title">
        <div className="issue-product__terms-inner">
          <h2 className="reveal" id="issue-02-terms-title">提供条件</h2>
          <dl className="issue-product__term-list reveal">
            <div><dt>商品</dt><dd>DUST LINE ISSUE 02／季刊デジタル雑誌</dd></div>
            <div><dt>価格</dt><dd>{issue02Announcement.priceLabel}（税込・日本円）</dd></div>
            <div><dt>課金</dt><dd>1号ごとの単品購入。自動更新や定期課金はありません。</dd></div>
            <div><dt>提供</dt><dd>販売中の号は、決済完了後に会員アカウントへ閲覧権限を付与します。</dd></div>
            <div><dt>閲覧期間</dt><dd>購入した号は、原則として閲覧期限を設けず、無期限で閲覧できます。</dd></div>
            <div><dt>閲覧環境</dt><dd>インターネット接続と、更新が提供されている一般的なWebブラウザが必要です。</dd></div>
            <div><dt>保存</dt><dd>購入後、マイライブラリから第2号を開き、「PDFをダウンロード」を選ぶと、保存したPDFをオフラインでも読めます。</dd></div>
          </dl>
          <nav className="issue-product__policy-links reveal" aria-label="販売条件に関するページ">
            <a href={commercialDisclosurePath}>特定商取引法に基づく表記 <Arrow /></a>
            <a href={refundPolicyPath}>返金・キャンセルポリシー <Arrow /></a>
            <a href={digitalDeliveryPath}>デジタル商品の提供条件 <Arrow /></a>
          </nav>
        </div>
      </section>

      <section className="issue-product__closing" aria-labelledby="issue-02-closing-title">
        <div className="reveal">
          <p>ISSUE 02 / DUST LINE</p>
          <h2 id="issue-02-closing-title">ユーラシア<br />大陸横断。</h2>
        </div>
        <div className="issue-product__closing-actions reveal">
          {saleOpen
            ? <a className="issue-product__primary-link" href="#issue-02-purchase">第2号の購入・閲覧へ <Arrow /></a>
            : <a className="issue-product__primary-link" href="/library/">マイライブラリへ <Arrow /></a>}
          <a href="/issues/issue-01/">創刊号を無料で読む <Arrow /></a>
          <a href={magazinePath}>DUST LINEについて <Arrow /></a>
          <a href={contactUrl}>商品について問い合わせる <Arrow /></a>
        </div>
      </section>
    </main>
  )
}
