import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import HokkaidoArticle from './HokkaidoArticle'
import MichinokuRallyArticle from './MichinokuRallyArticle'
import Ktm990Article from './Ktm990Article'
import MachineFileArticle from './MachineFileArticle'
import PaintPricePage from './PaintPricePage'
import PartsPage from './PartsPage'
import GuardFactoryStory from './GuardFactoryStory'
import GuardFactoryProductPage from './GuardFactoryProducts'
import DjebelUnderGuardArticle, { UnderGuardTeaser } from './DjebelUnderGuardArticle'
import { underGuardLaunch } from './djebel-under-guard'
import { guardFactoryProducts, guardFactoryProductPath } from './guard-factory-products'
import WorldTripArticle from './WorldTripArticle'
import CategoryPage from './CategoryPages'
import MotorradShizuokaPage, { ShopIndexPage } from './ShopPages'
import HotelAzPage from './HotelAzPage'
import TouringGearPage from './TouringGearPage'
import GearGuideArticle from './GearGuideArticle'
import { gearGuides } from './gear-guides'
import Issue01DigestArticle, { Issue01DigestIndex } from './Issue01Digests'
import { issue01Digests } from './issue01-digests'
import OffroadMagazinePage from './OffroadMagazinePage'
import Issue02ProductPage from './Issue02ProductPage'
import ReleaseDelayNoticePage from './ReleaseDelayNoticePage'
import MemberPage from './MemberPages'
import { firstIssue, getIssueSlug, issue02Announcement } from './member-content'
import AnalyticsConsent from './AnalyticsConsent'
import LineCommunity from './LineCommunity'
import EnglishLink from './EnglishLink'
import ContactPage from './ContactPage'
import StockistPage from './StockistPage'
import { F450Guide, FinishGallery, PrintGuide } from './ReaderGuides'
import { membershipPath } from './lib/member-navigation'
import { contactRecipient } from './lib/contact'
import { trackAnalyticsEvent } from './lib/analytics'
import { prepareVerificationEmail } from './lib/verificationEmail'
import './styles.css'

prepareVerificationEmail()

const assetPath = (filename) => `${import.meta.env.BASE_URL}images/${filename}`
const homePath = import.meta.env.BASE_URL
const companyPagePath = `${homePath}company/`
const goodsPagePath = `${homePath}goods/`
const advertisePagePath = `${homePath}advertise/`
const stockistPagePath = `${homePath}stockists/`
const privacyPagePath = `${homePath}privacy/`
const commercialDisclosurePagePath = `${homePath}commercial-disclosure/`
const refundPolicyPagePath = `${homePath}refund-policy/`
const digitalDeliveryPagePath = `${homePath}digital-delivery/`
const travelPagePath = `${homePath}travel/`
const buildPagePath = `${homePath}build/`
const garagePagePath = `${homePath}garage/`
const partsPagePath = `${homePath}parts/`
const guardFactoryPath = `${homePath}guard-factory/`
const shopsPagePath = `${homePath}shops/`
const paintPagePath = `${homePath}paint/`
const magazinePagePath = `${homePath}offroad-bike-magazine/`
const issue02ProductPagePath = `${homePath}magazine/issue-02/`
const homeNewsPath = `${homePath}#news`
const signupPagePath = `${homePath}account/signup/`
const libraryPagePath = `${homePath}library/`
const contactFormUrl = `${homePath}contact/`
const advertiseContactUrl = `${contactFormUrl}?topic=advertising`
const partsContactUrl = `${contactFormUrl}?topic=parts`
const underGuardContactUrl = `${partsContactUrl}&product=${underGuardLaunch.slug}`
const underGuardArticlePath = `${homePath}${underGuardLaunch.path.slice(1)}`
const magazineContactUrl = `${contactFormUrl}?topic=magazine`
const paintFormUrl = `${partsContactUrl}&service=paint`
const suzuriShopUrl = 'https://suzuri.jp/dustline'
const officialXUrl = 'https://x.com/DUSTLINE_ADV'
const officialInstagramUrl = 'https://www.instagram.com/dustlineadv/'
const supportEmail = contactRecipient

const stories = [
  {
    category: 'BUILD LOG 001',
    title: '世界一周に行こうとしたら。',
    excerpt: 'なぜKLR650、なぜ37L。そして旅が止まった理由。世界一周仕様を作った記録。',
    image: assetPath('world-trip/completed-klr650.jpg'),
    href: `${homePath}articles/world-trip/`,
    className: 'story--wide',
  },
  {
    category: 'MACHINE FILE 001',
    title: '大陸横断マシン',
    excerpt: '60Lタンク、トリプルヘッドライト、6mmアーマー。ガードファクトリーが仕立てた一台。',
    image: assetPath('bike-profile.jpg'),
    href: `${homePath}articles/machine-file-001/`,
    className: 'story--tall',
  },
]

const goods = [
  {
    category: 'LIMITED EDITION / FOUNDING & SUPPORT CREW',
    title: 'ファウンディング、サポーターエディション',
    titleLines: ['ファウンディング、', 'サポーターエディション'],
    description: 'DUST LINEの立ち上げに関わったファウンディングメンバーとサポーターのための期間限定モデル。白T・黒Tの2カラーを用意しています。',
    href: suzuriShopUrl,
    linkLabel: '限定版をSUZURIで見る',
    badge: 'LIMITED EDITION',
    wide: true,
    images: [
      {
        src: assetPath('goods/suzuri/dust-line-founding-support-white-back-suzuri.webp'),
        alt: 'SUZURIで販売中のファウンディング、サポーターエディション白T背面',
        side: 'WHITE T',
      },
      {
        src: assetPath('goods/suzuri/dust-line-founding-support-black-back-suzuri.webp'),
        alt: 'SUZURIで販売中のファウンディング、サポーターエディション黒T背面',
        side: 'BLACK T',
      },
    ],
  },
  {
    category: 'T-SHIRT 01 / OFFICIAL',
    title: 'DUST LINE OFFICIAL T-SHIRT',
    description: '白ボディの胸元にDUST LINEロゴ、背面に日本縦断ルートを配置した公式モデル。',
    href: 'https://suzuri.jp/dustline/20413142/t-shirt/s/white',
    images: [
      {
        src: assetPath('goods/suzuri/dust-line-official-white-front-suzuri.webp'),
        alt: 'SUZURIで販売中の白いDUST LINE公式Tシャツ前面',
        side: 'FRONT',
      },
      {
        src: assetPath('goods/suzuri/dust-line-official-white-back-suzuri.webp'),
        alt: 'SUZURIで販売中の白いDUST LINE公式Tシャツ背面',
        side: 'BACK',
      },
    ],
  },
  {
    category: 'T-SHIRT 02 / ROUTE MAP',
    title: 'ROUTE JAPAN T-SHIRT',
    description: 'アッシュボディの胸元に淡色ロゴ、背面に日本列島と縦断ルートを大きく配置。',
    href: 'https://suzuri.jp/dustline/20413378/t-shirt/s/ash',
    images: [
      {
        src: assetPath('goods/suzuri/dust-line-route-japan-ash-front-suzuri.webp'),
        alt: 'SUZURIで販売中のアッシュ色ROUTE JAPAN Tシャツ前面',
        side: 'FRONT',
      },
      {
        src: assetPath('goods/suzuri/dust-line-route-japan-ash-back-suzuri.webp'),
        alt: 'SUZURIで販売中のアッシュ色ROUTE JAPAN Tシャツ背面',
        side: 'BACK',
      },
    ],
  },
]

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  )
}

function MenuIcon({ open }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 17h16" />}
    </svg>
  )
}

function Header({ currentPage = null }) {
  const [open, setOpen] = useState(false)
  const [expandedGroup, setExpandedGroup] = useState(null)
  const headerRef = useRef(null)
  const menuRef = useRef(null)
  const subpage = Boolean(currentPage)
  const closeMenu = () => { setOpen(false); setExpandedGroup(null) }
  const articleLinks = [
    { href: `${homePath}articles/issue-01/`, label: '創刊号ダイジェスト', page: 'issue-digests' },
    { href: travelPagePath, label: '旅の記録', page: 'travel' },
    { href: `${homePath}gear/`, label: 'ツーリング装備', page: 'gear' },
    { href: buildPagePath, label: '車両製作', page: 'build' },
    { href: garagePagePath, label: 'ガレージ記事', page: 'garage' },
  ]
  const aboutLinks = [
    { href: companyPagePath, label: 'DUST LINEについて', page: 'company' },
    { href: goodsPagePath, label: '公式グッズ', page: 'goods' },
    { href: advertisePagePath, label: '広告・掲載のご相談', page: 'advertise' },
    { href: stockistPagePath, label: '紙版の取扱店募集', page: 'stockists' },
    { href: contactFormUrl, label: 'お問い合わせ', page: 'contact' },
    { href: suzuriShopUrl, label: 'グッズを購入（SUZURI）', external: true },
    { href: officialXUrl, label: '公式X', external: true },
  ]

  const renderGroup = (id, label, links) => (
    <div className="nav__group">
      <button
        id={`nav-${id}-toggle`}
        className="nav__group-toggle"
        type="button"
        aria-expanded={expandedGroup === id}
        aria-controls={`nav-${id}-links`}
        data-current={links.some((link) => link.page === currentPage) || undefined}
        onClick={() => setExpandedGroup((value) => value === id ? null : id)}
      >
        {label}<span aria-hidden="true">⌄</span>
      </button>
      <div id={`nav-${id}-links`} className="nav__submenu" hidden={expandedGroup !== id}>
        {links.map((link) => (
          <a key={link.href} href={link.href} aria-current={currentPage === link.page ? 'page' : undefined}
            target={link.external ? '_blank' : undefined} rel={link.external ? 'noreferrer' : undefined}
            onClick={closeMenu}>
            {link.label}{link.external && <span aria-hidden="true">↗</span>}
          </a>
        ))}
      </div>
    </div>
  )

  useEffect(() => {
    const close = () => { setOpen(false); setExpandedGroup(null) }
    const closeOutside = (event) => {
      if (!headerRef.current?.contains(event.target)) close()
    }
    window.addEventListener('resize', close)
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      window.removeEventListener('resize', close)
      document.removeEventListener('pointerdown', closeOutside)
    }
  }, [])

  return (
    <header className="site-header" ref={headerRef} onKeyDown={(event) => {
      if (event.key !== 'Escape') return
      if (expandedGroup) {
        document.getElementById(`nav-${expandedGroup}-toggle`)?.focus()
        setExpandedGroup(null)
      } else if (open) {
        closeMenu()
        menuRef.current?.focus()
      }
    }} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) closeMenu()
    }}>
      <a className="brand" href={subpage ? homePath : '#top'} aria-label="DUST LINE ホーム">
        <span>DUST LINE</span>
        <small>ADVENTURE JOURNAL</small>
      </a>
      <EnglishLink className="site-language" onClick={closeMenu} />
      <button
        ref={menuRef}
        className="menu-button"
        type="button"
        aria-label={open ? 'メニューを閉じる' : 'メニューを開く'}
        aria-expanded={open}
        aria-controls="site-navigation"
        onClick={() => { setOpen((value) => !value); setExpandedGroup(null) }}
      >
        <MenuIcon open={open} />
      </button>
      <nav id="site-navigation" className={open ? 'nav nav--open' : 'nav'} aria-label="メインナビゲーション">
        <a href={magazinePagePath} aria-current={currentPage === 'magazine' ? 'page' : undefined} onClick={closeMenu}>雑誌を読む</a>
        {renderGroup('articles', '記事を読む', articleLinks)}
        <a href={partsPagePath} aria-current={currentPage === 'parts' ? 'page' : undefined} onClick={closeMenu}>パーツ</a>
        <a href={paintPagePath} aria-current={currentPage === 'paint' ? 'page' : undefined} onClick={closeMenu}>塗装サービス</a>
        <a href={shopsPagePath} aria-current={currentPage === 'shops' ? 'page' : undefined} onClick={closeMenu}>ショップ紹介</a>
        {renderGroup('about', 'ご案内', aboutLinks)}
        <a className="nav__cta" href={libraryPagePath} aria-current={currentPage === 'member' ? 'page' : undefined} onClick={closeMenu}>会員ページ</a>
      </nav>
    </header>
  )
}

function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero__image" style={{ backgroundImage: `url(${assetPath('hero-rider.jpg')})` }} role="img" aria-label="ダートを走るアドベンチャーバイク" />
      <div className="hero__veil" />
      <div className="hero__content">
        <p className="eyebrow">ADVENTURE MOTORCYCLE JOURNAL</p>
        <h1><span>道の先ではなく、</span><span>道の外へ。</span></h1>
        <p className="hero__lead">オフロードバイクとアドベンチャーバイクの季刊誌、DUST LINE。旅の記録と、走るための車両づくりを届けます。</p>
        <a className="button button--accent" href={firstIssue.readerPath} onClick={() => trackAnalyticsEvent('signup_cta_click')}>創刊号を無料で読む <ArrowIcon /></a>
        <p className="hero__reading-note">全130ページ ・ 無料会員登録で閲覧</p>
      </div>
      <a className="hero-issue" id="issue-02-preview" href={issue02ProductPagePath}>
        <img
          src={assetPath('magazine/issue-02/issue-02-cover-480.webp')}
          srcSet={`${assetPath('magazine/issue-02/issue-02-cover-480.webp')} 480w, ${assetPath('magazine/issue-02/issue-02-cover-960.webp')} 960w`}
          sizes="(max-width: 760px) 28vw, 254px"
          width="480" height="679"
          alt="DUST LINE 第2号の表紙"
          decoding="async"
        />
        <div className="hero-issue__copy">
          <p><strong>第2号 発売中</strong><span>電子版 {issue02Announcement.priceLabel}（税込）</span></p>
          <h2>ユーラシア大陸横断。</h2>
          <span>第2号の目次・購入へ <ArrowIcon /></span>
        </div>
      </a>
    </section>
  )
}

function HomeShortcuts() {
  return (
    <nav className="home-shortcuts" aria-label="目的から探す">
      <a href="#news">NEWS <ArrowIcon /></a>
      <a href="#stories">記事を読む <ArrowIcon /></a>
      <a href={partsPagePath}>パーツを探す <ArrowIcon /></a>
      <a href={paintPagePath}>塗装料金・見積もり <ArrowIcon /></a>
    </nav>
  )
}


function HomeNews() {
  return (
    <section className="home-news" id="news" aria-labelledby="home-news-title">
      <div className="home-news__inner">
        <h2 id="home-news-title" className="home-news__title">NEWS</h2>
        <UnderGuardTeaser assetPath={assetPath} articlePath={underGuardArticlePath} />
        <div className="home-news__briefs">
          <article className="home-news__brief">
            <h3>DUST LINE公式Instagramを開設しました</h3>
            <p>誌面の予告や、Web記事で紹介した旅とバイクの写真、新製品の情報をお届けします。</p>
            <a className="text-link" href={officialInstagramUrl} target="_blank" rel="noreferrer">
              Instagram @dustlineadv <ArrowIcon />
            </a>
          </article>
          <article className="home-news__brief">
            <h3>DUST LINE 第2号 発売中</h3>
            <p>特集「ユーラシア大陸横断。」を収録。全122ページの電子版をブラウザで読めるほか、PDFでも保存できます。</p>
            <a className="text-link" href={issue02ProductPagePath}>第2号の目次・購入へ <ArrowIcon /></a>
          </article>
        </div>
      </div>
    </section>
  )
}

function EditorialTeam({ page = false }) {
  return (
    <div
      className={`editorial-team reveal${page ? ' editorial-team--page' : ''}`}
      aria-labelledby="editorial-team-title"
    >
      <div className="editorial-team__heading">
        <p>EDITORIAL TEAM</p>
        <h2 id="editorial-team-title">つくる人</h2>
      </div>
      <div className="editorial-team__profiles">
        <article className="editorial-profile">
          <header className="editorial-profile__header">
            <p>EDITOR-IN-CHIEF</p>
            <h3>小長谷 一行 <small>通称 ぽんさん</small></h3>
          </header>
          <dl className="editorial-profile__details">
            <div><dt>バイク歴</dt><dd>17年</dd></div>
            <div><dt>愛車</dt><dd>BMW F 450 GS</dd></div>
            <div><dt>得意分野</dt><dd>車両整備、溶接、塗装、研磨</dd></div>
            <div><dt>DUST LINEでの担当</dt><dd>記事制作、車両製作、塗装、溶接</dd></div>
            <div>
              <dt>雑誌を作る理由</dt>
              <dd>
                紙媒体から電子書籍へと時代が変化し、素晴らしい雑誌が廃刊となっていく中で、
                さらに面白い記事を作りたかったから。
              </dd>
            </div>
            <div>
              <dt>代表記事</dt>
              <dd>37L IMSビッグタンク／60Lタンク・トリプルヘッドライト／1190北海道ツーリング</dd>
            </div>
          </dl>
        </article>

        <article className="editorial-profile editorial-profile--with-portrait">
          <header className="editorial-profile__header">
            <p>DEPUTY EDITOR-IN-CHIEF</p>
            <h3>小池 将史 <small>通称 ジュニア</small></h3>
          </header>
          <div className="editorial-profile__body">
            <figure className="editorial-profile__portrait">
              <img
                src={assetPath('editorial-koike-junior.jpg')}
                width="339"
                height="714"
                alt="林道でアドベンチャーバイクに乗る副編集長の小池将史"
                loading="lazy"
                decoding="async"
              />
            </figure>
            <dl className="editorial-profile__details">
              <div><dt>バイク歴</dt><dd>17年</dd></div>
              <div><dt>愛車</dt><dd>R1300GS、ジェベル250XC</dd></div>
              <div><dt>得意分野</dt><dd>ツーリング、林道</dd></div>
              <div><dt>DUST LINEでの担当</dt><dd>ツーリング記事、車両記事、部品製作</dd></div>
              <div>
                <dt>雑誌を作る理由</dt>
                <dd>
                  ツーリングを通じて自身が感じたことや、皆さんに伝えたいと思ったことを
                  電子書籍で書けるから。
                </dd>
              </div>
            </dl>
          </div>
        </article>

        <article className="editorial-profile editorial-profile--with-portrait">
          <header className="editorial-profile__header">
            <p>TEST RIDER</p>
            <h3>村松 大 <small>通称 D</small></h3>
          </header>
          <div className="editorial-profile__body">
            <figure className="editorial-profile__portrait">
              <img
                src={assetPath('editorial-muramatsu-d.jpg')}
                width="313"
                height="558"
                alt="アドベンチャーバイクで走るテストライダーの村松大"
                loading="lazy"
                decoding="async"
              />
            </figure>
            <dl className="editorial-profile__details">
              <div><dt>バイク歴</dt><dd>25年</dd></div>
              <div><dt>愛車</dt><dd>990ADVENTURE S、XR125、RG125</dd></div>
              <div><dt>得意分野</dt><dd>バイク遊び</dd></div>
              <div><dt>DUST LINEでの担当</dt><dd>企画、記事制作</dd></div>
              <div><dt>雑誌を作る理由</dt><dd>雑誌はロマン</dd></div>
            </dl>
          </div>
        </article>

        <article className="editorial-profile editorial-profile--photographer" id="photographer">
          <header className="editorial-profile__header">
            <p>PHOTOGRAPHER</p>
            <h3>石川 大貴</h3>
          </header>
          <div className="editorial-profile__body">
            <figure className="editorial-profile__work">
              <img
                src={assetPath('michinoku-rally/12-640.webp')}
                width="640"
                height="480"
                alt="夕暮れの山を背に並ぶ、みちのくアドベンチャーラリーの参加車両"
                loading="lazy"
                decoding="async"
              />
              <figcaption>みちのくの夕暮れ　撮影：石川大貴</figcaption>
            </figure>
            <dl className="editorial-profile__details">
              <div><dt>バイク歴</dt><dd>16年（2026年10月時点）</dd></div>
              <div><dt>愛車</dt><dd>R1250GS、その他多数</dd></div>
              <div><dt>DUST LINEでの担当</dt><dd>カメラマン（取材・ラリー撮影）</dd></div>
              <div>
                <dt>撮影記事</dt>
                <dd>
                  <a href={`${homePath}articles/michinoku-adventure-rally/`}>みちのくアドベンチャーラリー</a>
                  <a href={`${issue02ProductPagePath}#issue-02-jsdf`}>国を護るオートバイ（第2号紹介）</a>
                </dd>
              </div>
            </dl>
          </div>
        </article>
      </div>
    </div>
  )
}

function CompanyPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = '運営情報 | DUST LINE'
    if (!window.location.hash) window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [])

  return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="company" />
      <main className="company-page" id="main">
        <section className="company-page__hero">
          <div className="company-page__word" aria-hidden="true">COMPANY</div>
          <div className="company-page__hero-inner reveal">
            <p className="eyebrow">DUST LINE / COMPANY PROFILE</p>
            <h1>運営情報</h1>
            <p>DUST LINEをつくる編集部メンバーと、発行・運営する事業者を紹介します。</p>
          </div>
          <div className="company-page__index" aria-hidden="true"><span>DL</span><span>INFO</span><span>JPN</span></div>
        </section>

        <section className="company-page__content section">
          <EditorialTeam page />
          <div className="company-profile reveal">
            <div className="company-profile__heading">
              <p>COMPANY PROFILE</p>
              <h2 id="company-profile-title">事業者情報</h2>
            </div>
            <dl className="company-profile__details">
              <div><dt>運営会社</dt><dd>DUST LINE</dd></div>
              <div>
                <dt>所在地</dt>
                <dd><address>〒421-3115 静岡県静岡市清水区由比西倉澤838-2</address></dd>
              </div>
              <div><dt>代表者</dt><dd>小長谷一行</dd></div>
              <div><dt>電話番号</dt><dd><a href="tel:+815017850018">050-1785-0018</a></dd></div>
              <div><dt>事業内容</dt><dd>出版・Webメディア運営・コンテンツ制作</dd></div>
              <div>
                <dt>関連事業</dt>
                <dd>
                  <a
                    href="https://apps.dustline.jp/"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="DUSTLINE アプリ開発事業部（新しいタブで開きます）"
                  >
                    DUSTLINE アプリ開発事業部
                  </a>
                  <br />
                  iOS / Androidアプリの企画・開発・運用、アプリ利用者向けサポート
                </dd>
              </div>
              <div><dt>運営媒体</dt><dd>DUST LINE</dd></div>
              <div><dt>URL</dt><dd><a href="https://dustline.jp">dustline.jp</a></dd></div>
              <div>
                <dt>お問い合わせ</dt>
                <dd>
                  <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
                  <br />
                  <a href={contactFormUrl}>
                    お問い合わせフォーム
                  </a>
                </dd>
              </div>
            </dl>
          </div>
          <a className="company-page__back text-link" href={homePath}>DUST LINEトップへ <ArrowIcon /></a>
        </section>
      </main>
      <Footer currentPage="company" />
    </>
  )
}

function GoodsPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = '公式オンラインショップ | DUST LINE'
    window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [])

  return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="goods" />
      <main className="goods-page" id="main">
        <section className="goods-page__hero">
          <div className="goods-page__word" aria-hidden="true">GOODS</div>
          <div className="goods-page__hero-inner reveal">
            <p className="eyebrow">DUST LINE / OFFICIAL GOODS</p>
            <p className="goods-page__status">ONLINE STORE / NOW OPEN</p>
            <h1><span>公式ショップ</span><span>日本縦断Tシャツ</span></h1>
            <p className="goods-page__lead">
              旅と機械、雑誌づくりから生まれたDUST LINEの公式グッズを、SUZURIで販売しています。
              商品の価格、サイズ、発送予定はショップの商品ページでご確認ください。
            </p>
            <div className="goods-page__actions">
              <a className="button button--accent" href={suzuriShopUrl} target="_blank" rel="noreferrer">SUZURIショップを見る <ArrowIcon /></a>
            </div>
          </div>
          <div className="goods-page__index" aria-hidden="true"><span>DL</span><span>GOODS</span><span>001</span></div>
        </section>

        <section className="goods-page__content section" aria-labelledby="goods-lineup-title">
          <header className="goods-page__intro reveal">
            <div className="section-label"><span>01</span><span>NOW ON SALE</span></div>
            <div>
              <p>OFFICIAL GOODS / ONLINE STORE</p>
              <h2 id="goods-lineup-title">SUZURIで販売中。</h2>
              <p>現在販売中の公式Tシャツです。画像はSUZURIの商品ページと同じ前面・背面プレビューを掲載しています。</p>
            </div>
          </header>

          <div className="goods-grid">
            {goods.map((item, index) => (
              <article
                className={`goods-card reveal${item.wide ? ' goods-card--wide' : ''}`}
                key={item.title}
                style={{ '--delay': `${index * 70}ms` }}
              >
                <figure className="goods-card__image goods-card__image--pair">
                  {item.images.map((image, imageIndex) => (
                    <div className="goods-card__side" key={image.side}>
                      <img src={image.src} alt={image.alt} loading={index > 0 || imageIndex > 0 ? 'lazy' : 'eager'} decoding="async" />
                      <small>{image.side}</small>
                    </div>
                  ))}
                  <span>{item.badge || 'NOW ON SALE'}</span>
                </figure>
                <div className="goods-card__copy">
                  <p>{item.category}</p>
                  <h3>
                    {item.titleLines
                      ? item.titleLines.map((line) => <span key={line}>{line}</span>)
                      : item.title}
                  </h3>
                  <p>{item.description}</p>
                  <a className="goods-card__link" href={item.href} target="_blank" rel="noreferrer">{item.linkLabel || 'この商品をSUZURIで見る'} <ArrowIcon /></a>
                </div>
              </article>
            ))}
          </div>

          <aside className="goods-page__notice reveal">
            <div>
              <p>OFFICIAL ONLINE SHOP</p>
              <h2>走る日にも、<br />つくらない日にも。</h2>
            </div>
            <div>
              <p>DUST LINEの公式グッズは、SUZURIが製造・発送します。最新の商品ラインナップは公式ショップでご確認ください。</p>
              <a className="button button--accent" href={suzuriShopUrl} target="_blank" rel="noreferrer">公式ショップへ <ArrowIcon /></a>
            </div>
          </aside>

          <a className="goods-page__back text-link" href={homePath}>DUST LINEトップへ <ArrowIcon /></a>
        </section>
      </main>
      <Footer currentPage="goods" />
    </>
  )
}

function AdvertisePage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = '広告掲載・協賛のご相談｜DUST LINE'
    window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [])

  const partnerCategories = [
    ['01', 'バイクショップ', '販売・整備・カスタム・レンタルなど、ライダーの拠点になるお店。'],
    ['02', '工具・設備', 'ハンドツール、工作機械、ガレージ設備、ケミカル用品など。'],
    ['03', 'パーツ・用品', '車両パーツ、装備、ウェア、キャンプ・ツーリング用品など。'],
    ['04', '溶接・加工', '金属加工、部品製作、ワンオフ製作、修理に関わる事業者様。'],
    ['05', '塗装・鈑金', '車両塗装、補修、鈑金、表面処理、仕上げに関わる事業者様。'],
    ['06', '旅を支える仕事', '宿泊、輸送、フェリー、アウトドアなど、バイク旅に関わるサービス。'],
  ]

  return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="advertise" />
      <main className="advertise-page" id="main">
        <section className="advertise-hero">
          <div className="advertise-hero__word" aria-hidden="true">PARTNERS</div>
          <div className="advertise-hero__copy reveal">
            <p className="eyebrow">DUST LINE / AD PARTNERS</p>
            <p className="advertise-hero__status">第3号以降の広告掲載・協賛</p>
            <h1>バイクに関わる仕事を、<br />誌面へ。</h1>
            <p>DUST LINEでは、バイクの旅や整備を支えるお店、メーカーの皆様から、誌面広告や企画協賛のご相談を受け付けています。</p>
            <div className="advertise-hero__actions">
              <a className="button button--accent" href={advertiseContactUrl}>掲載を相談する <ArrowIcon /></a>
              <a className="text-link" href={officialXUrl} target="_blank" rel="noreferrer">公式Xを見る <ArrowIcon /></a>
            </div>
          </div>
          <div className="advertise-hero__index" aria-hidden="true"><span>DL</span><span>AD</span><span>001</span></div>
        </section>

        <section className="advertise-page__content section" aria-labelledby="advertise-title">
          <header className="advertise-intro reveal">
            <div className="section-label"><span>01</span><span>PARTNERS WANTED</span></div>
            <div>
              <p>DUST LINE / PARTNERSHIP</p>
              <h2 id="advertise-title">どんな読者に、<br />何を届けたいですか。</h2>
              <p>DUST LINEの誌面を通して、読者に知ってほしい店、技術、道具、サービスをご紹介ください。規模の大小を問わず、バイクに関わる事業者様からのご相談を受け付けています。</p>
            </div>
          </header>

          <figure className="advertise-visual reveal">
            <img
              src={assetPath('magazine/issue-03/stockist-counter-issue-02.jpg')}
              width="1567" height="1045" alt="バイク用品カタログと並んで店頭に置かれたDUST LINE第2号"
              loading="eager"
              decoding="async"
            />
            <figcaption>DUST LINE / ISSUE 02</figcaption>
          </figure>

          <section className="advertise-categories" aria-labelledby="advertise-categories-title">
            <div className="advertise-section-heading reveal">
              <p>WHO WE ARE LOOKING FOR</p>
              <h2 id="advertise-categories-title">こんな事業者様を<br />募集しています。</h2>
            </div>
            <div className="advertise-category-grid">
              {partnerCategories.map(([number, title, description], index) => (
                <article className="advertise-category reveal" key={title} style={{ '--delay': `${index * 55}ms` }}>
                  <span>{number}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="advertise-details" aria-labelledby="advertise-details-title">
            <div className="advertise-details__heading reveal">
              <p>ADVERTISING / CONDITIONS</p>
              <h2 id="advertise-details-title">掲載について。</h2>
            </div>
            <dl className="advertise-details__list reveal">
              <div><dt>掲載料</dt><dd>ご希望の掲載号、内容、誌面の大きさを伺い、掲載条件や費用を個別にご案内します。</dd></div>
              <div><dt>募集対象</dt><dd>バイク、工具、部品製作、溶接、塗装・鈑金、ツーリングなど、バイクに関連する事業者様。</dd></div>
              <div><dt>掲載枠</dt><dd>誌面の掲載枠には限りがあります。ご相談の受付順や内容により、掲載できない場合があります。</dd></div>
              <div><dt>掲載内容</dt><dd>店名・事業内容・WebサイトやSNS・写真・ロゴ・読者へ伝えたいことなど。原稿が未完成でもご相談いただけます。</dd></div>
              <div><dt>誌面調整</dt><dd>DUST LINEの誌面に合わせ、文章やレイアウトを編集部で調整する場合があります。掲載前に内容をご確認いただきます。</dd></div>
            </dl>
          </section>

          <aside className="advertise-cta reveal">
            <div>
              <p>CONTACT / AD PARTNERS</p>
              <h2>広告・掲載のご相談</h2>
            </div>
            <div>
              <p>掲載したい内容やWebサイト・SNSが決まっている場合は、あわせてお送りください。公式Xからのご相談も受け付けています。</p>
              <div className="advertise-cta__actions">
                <a className="button button--accent" href={advertiseContactUrl}>お問い合わせフォーム <ArrowIcon /></a>
                <a className="button advertise-cta__x" href={officialXUrl} target="_blank" rel="noreferrer">公式X @DUSTLINE_ADV <ArrowIcon /></a>
              </div>
            </div>
          </aside>

          <a className="advertise-page__back text-link" href={homePath}>DUST LINEトップへ <ArrowIcon /></a>
        </section>
      </main>
      <Footer currentPage="advertise" />
    </>
  )
}

function FeaturedStory() {
  return (
    <section className="feature section" id="stories">
      <div className="section-label section-label--light reveal"><span>02</span><span>FEATURED STORY</span></div>
      <a
        className="feature__frame reveal"
        href={`${homePath}articles/ktm-990-adv-s/`}
        style={{ '--feature-image': `url(${assetPath('ktm-990-adv-s/01-dirt-slide.webp')})` }}
      >
        <img src={assetPath('ktm-990-adv-s/01-dirt-slide.webp')} alt="ダートでKTM 990 ADVENTURE Sをスライドさせるライダー" loading="lazy" decoding="async" />
        <div className="feature__shade" />
        <div className="feature__copy">
          <p>MACHINE PROFILE / 12 YEARS</p>
          <h2>KTM 990<br />ADVENTURE S。</h2>
          <span>2007年型に12年乗って分かった、ダートで際立つLC8。<ArrowIcon /></span>
        </div>
        <div className="feature__number" aria-hidden="true">03</div>
      </a>
    </section>
  )
}

function StoryGrid() {
  return (
    <section className="story-section section">
      <div className="story-grid">
        {stories.map((story, index) => {
          const content = (
            <>
              <div className="story__image"><img src={story.image} alt="" loading="lazy" decoding="async" /></div>
              <div className="story__meta">
                <p>{story.category}</p>
                <span>0{index + 2}</span>
              </div>
              <h3>{story.title}</h3>
              <p className="story__excerpt">{story.excerpt}</p>
              {!story.href && <span className="story__status">記事準備中</span>}
            </>
          )

          return (
            <article className={`story ${story.className} reveal`} key={story.title} style={{ '--delay': `${index * 90}ms` }}>
              {story.href ? (
                <a href={story.href} aria-label={`${story.title}を読む`}>{content}</a>
              ) : (
                <div className="story__pending" aria-label={`${story.title} 記事準備中`}>{content}</div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

function GarageServices() {
  return (
    <section className="home-garage" aria-label="パーツ販売と塗装サービス">
      <div className="home-garage__parts">
        <img src={assetPath(underGuardLaunch.photo)} alt="ジェベル250に装着したアンダーガード" loading="lazy" decoding="async" />
        <p>GUARD FACTORY</p>
        <h2>車種からパーツを探す。</h2>
        <div className="home-garage__links">
          <a href={`${partsPagePath}#guard-factory`}>ジェベル250 <ArrowIcon /></a>
          <a href={`${partsPagePath}#lineup`}>BMW F 450 GS <ArrowIcon /></a>
          <a href={`${homePath}parts/f450gs/`}>F450GS用ガードの装着例 <ArrowIcon /></a>
            <a href={guardFactoryPath}>ガードファクトリーとは？ <ArrowIcon /></a>
        </div>
        <a className="button" href={partsPagePath}>全製品を見る <ArrowIcon /></a>
      </div>
      <div className="home-garage__paint">
        <img
          src={assetPath('paint-service/paint-finish-960.webp')}
          srcSet={[640, 960, 1440].map((w) => `${assetPath(`paint-service/paint-finish-${w}.webp`)} ${w}w`).join(', ')}
          sizes="(max-width: 760px) 88vw, 42vw"
          alt="塗装したホイールとブレーキキャリパー" loading="lazy" decoding="async"
        />
        <p>DUST LINE GARAGE</p>
        <h2>バイク部品の塗装。</h2>
        <div className="home-garage__links">
          <a href={`${paintPagePath}#paint-catalog-title`}>料金表 <ArrowIcon /></a>
          <a href={`${paintPagePath}#paint-work-title`}>施工例 <ArrowIcon /></a>
        </div>
        <a className="button" href={paintFormUrl}>塗装の見積もりを相談する <ArrowIcon /></a>
      </div>
    </section>
  )
}

function Issue() {
  return (
    <section className="issue section" id="issue">
      <div className="issue__background" aria-hidden="true">ISSUE 01</div>
      <div className="issue__visual reveal">
        <div className="issue__cover-wrap">
          <img
            src={assetPath('cover-issue-01-r1200gs.webp')}
            alt="ガードファクトリー製R1200GSが砂煙の中を走るDUST LINE創刊号表紙"
            loading="lazy"
            decoding="async"
          />
          <span className="issue__tag">DIGITAL EDITION</span>
        </div>
      </div>
      <div className="issue__copy reveal">
        <div className="section-label section-label--light"><span>03</span><span>FIRST ISSUE</span></div>
        <p className="issue__status">{firstIssue.issueNumber} / {firstIssue.releaseDate} / FREE</p>
        <h2>BEYOND<br />THE PAVEMENT</h2>
        <p>
          創刊号は、舗装路の向こう側へ踏み出すための一冊。
          ロングライド、積載、装備、ものづくり、そして旅の途中で出会った風景を全130ページに収録しました。
        </p>
        <dl className="issue__details">
          <div><dt>FORMAT</dt><dd>Digital Edition</dd></div>
          <div><dt>PRICE</dt><dd>Free</dd></div>
          <div><dt>RELEASE</dt><dd><time dateTime={firstIssue.releaseDate}>{firstIssue.releaseDateLabel} 公開</time></dd></div>
        </dl>
        <a className="button button--outline" href={firstIssue.readerPath}>創刊号を無料で読む <ArrowIcon /></a>
      </div>
    </section>
  )
}

function PrivacyPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'プライバシー・免責事項 | DUST LINE'
    window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [])

  return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="privacy" />
      <main className="company-page legal-page" id="main">
        <section className="company-page__hero legal-page__hero">
          <div className="company-page__word" aria-hidden="true">POLICY</div>
          <div className="company-page__hero-inner reveal">
            <p className="eyebrow">DUST LINE / SITE POLICY</p>
            <h1>プライバシー<br />・免責事項</h1>
            <p>当サイトをご利用いただく際の、情報の取り扱いと注意事項をご案内します。</p>
          </div>
          <div className="company-page__index" aria-hidden="true"><span>DL</span><span>POLICY</span><span>JPN</span></div>
        </section>

        <section className="legal-page__content section" aria-labelledby="legal-title">
          <header className="legal-page__intro reveal">
            <p>PRIVACY &amp; DISCLAIMER</p>
            <h2 id="legal-title">安心して読んでいただくために。</h2>
            <p>DUST LINE（以下「当サイト」）は、読者の皆さまの情報を必要な範囲で適切に取り扱います。本ページでは、現在のサイト運営に即した方針を記載しています。</p>
          </header>

          <div className="legal-page__sections">
            <section className="legal-block reveal">
              <div className="legal-block__heading"><span>01</span><h3>取得する情報</h3></div>
              <div className="legal-block__body">
                <p>お問い合わせフォームをご利用の場合、氏名、メールアドレス、お問い合わせ内容など、送信者が入力した情報を受け取ることがあります。</p>
                <p>サイト内のお問い合わせは、Cloudflareのメール送信機能を通じてDUST LINEのGmailの窓口へ届け、回答と対応の管理に利用します。</p>
                <p>会員登録では、メールアドレス、認証情報、登録日時、ログインに必要な技術情報を取り扱います。ニュースレターは現在準備中であり、広告・案内メールの受信は会員登録とは分離して扱います。</p>
                <p>部品の無料仮予約では、商品、希望数量、氏名、メールアドレス、受付日時、同意した条件の版を取り扱います。仮予約の管理と、その商品に関する販売条件・発送時期のご案内に利用し、広告メールの登録は行いません。この段階では住所やカード情報を取得しません。</p>
                <p>利用者が「許可する」を選んだ場合に限り、Google Analytics 4を使用して、公開ページの閲覧、登録手続きの進行状況、電子版の購入手続きの開始と完了、Amazonへの移動、塗装見積もりや紙版などのお問い合わせの送信完了を計測します。電子版の決済結果を照合するため、同じタブ内に注文番号を一時保存します。当サイトが設定する計測イベントには、注文番号、メールアドレス、パスワード、認証コード、ユーザーID、入力内容を含めません。許可しない場合、Google Analyticsのタグは読み込まれません。</p>
                <p>ただし、サイトや外部フォームの提供事業者が、サービスの維持や安全確保のためにアクセス情報等を取り扱う場合があります。詳細は各事業者の方針をご確認ください。</p>
              </div>
            </section>

            <section className="legal-block reveal">
              <div className="legal-block__heading"><span>02</span><h3>利用目的</h3></div>
              <div className="legal-block__body">
                <p>お預かりした情報は、会員認証、購入・閲覧権限の管理、お問い合わせへの回答、必要な連絡、サイト運営上の確認、不正利用や安全上の問題への対応のために利用します。</p>
                <p>ご本人の同意がある場合、または法令に基づく場合などを除き、利用目的を超えて取り扱うことはありません。</p>
              </div>
            </section>

            <section className="legal-block reveal">
              <div className="legal-block__heading"><span>03</span><h3>第三者提供と管理</h3></div>
              <div className="legal-block__body">
                <p>法令に基づく場合や、人の生命・身体・財産の保護のために必要な場合などを除き、個人情報を本人の同意なく第三者へ提供しません。</p>
                <p>取得した情報について、紛失、漏えい、不正アクセスなどを防ぐため、運営上合理的な範囲で安全管理に努めます。</p>
              </div>
            </section>

            <section className="legal-block reveal">
              <div className="legal-block__heading"><span>04</span><h3>外部サービス</h3></div>
              <div className="legal-block__body">
                <p>{import.meta.env.VITE_DUSTLINE_CUTOVER === 'true' ? '会員登録、認証コードまたはメールリンクによる認証、購入履歴の管理、誌面の配信にはCloudflareを、' : '会員登録と認証にはSupabaseを、'}同意いただいた場合のアクセス解析にはGoogle Analytics 4を利用します。また、当サイトにはSUZURI、X、Instagramなど外部サービスへのリンクがあります。各サービスで取り扱われる情報には、それぞれの利用規約・プライバシーポリシーが適用されます。</p>
                <p>「English」はGoogle翻訳による公開Webページの自動翻訳を別タブで開きます。選択した公開ページのURLがGoogleに送られます。会員ページ・認証用URLや、URLのクエリ・フラグメントに含まれる情報は翻訳リンクに含めません。翻訳には誤りが生じる場合があり、正式な内容は日本語の原文をご確認ください。画像内の文字や雑誌PDFの誌面は、この機能では翻訳されません。</p>
                <p>当サイトはAmazonアソシエイト・プログラムを利用しています。Amazonへのアフィリエイトリンクには紹介元を識別する情報が含まれ、リンク先でAmazonがCookie等を使用して購入などの成果を計測する場合があります。Amazonでの情報の取り扱いは、<a href="https://www.amazon.co.jp/gp/help/customer/display.html?nodeId=201909010" target="_blank" rel="noopener">Amazon.co.jpプライバシー規約</a>をご確認ください。</p>
                <p>部品の仮予約情報は{import.meta.env.VITE_DUSTLINE_CUTOVER === 'true' ? 'Cloudflare' : 'Supabase'}で管理します。不正送信を防ぐ安全確認にはCloudflare Turnstileを使用し、IPアドレスやブラウザ等の技術情報をCloudflareが処理します。詳しくは<a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noreferrer">Cloudflareプライバシーポリシー</a>をご確認ください。仮予約情報の訂正・取り消しは、受付番号を添えてお問い合わせください。</p>
                <p>アクセス解析への同意内容はブラウザに保存されます。変更を希望する場合は、ブラウザの当サイト用ストレージを削除すると再設定できます。Googleによる情報の取り扱いは、<a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Googleプライバシーポリシー</a>をご確認ください。</p>
                <p>外部サイトの内容、商品の購入、決済、配送、アカウント管理等については、各サービス提供者へご確認ください。</p>
              </div>
            </section>

            <section className="legal-block reveal">
              <div className="legal-block__heading"><span>05</span><h3>免責事項</h3></div>
              <div className="legal-block__body">
                <p>当サイトでは、掲載内容の正確性や安全性に配慮していますが、完全性、最新性、有用性を保証するものではありません。内容は予告なく変更・削除することがあります。</p>
                <p>ツーリング、車両整備、部品製作、溶接、塗装などの記事は、編集部の経験や取材に基づく情報です。実施にあたっては、車両の取扱説明書やメーカーの案内、法令、道路状況を確認し、必要に応じて専門家へご相談ください。</p>
                <p>当サイトの利用または掲載情報を参考にしたことにより生じた損害について、当サイトは法令上認められる範囲で責任を負いかねます。外部リンク先の利用についても同様です。</p>
              </div>
            </section>

            <section className="legal-block reveal">
              <div className="legal-block__heading"><span>06</span><h3>著作権</h3></div>
              <div className="legal-block__body">
                <p>当サイトに掲載する文章、写真、画像、ロゴ等の権利は、DUST LINEまたは各権利者に帰属します。私的利用や法令で認められる引用の範囲を超えた無断転載・複製・改変はご遠慮ください。</p>
              </div>
            </section>

            <section className="legal-block reveal">
              <div className="legal-block__heading"><span>07</span><h3>改定・お問い合わせ</h3></div>
              <div className="legal-block__body">
                <p>サービス内容や法令等の変更に応じて、本方針を見直すことがあります。重要な変更がある場合は当サイト上でお知らせします。</p>
                <p>情報の取り扱いに関するお問い合わせは、<a href={contactFormUrl}>お問い合わせフォーム</a>からご連絡ください。</p>
                <p className="legal-block__date">制定日：2026年7月17日</p>
              </div>
            </section>
          </div>

          <a className="company-page__back text-link" href={homePath}>DUST LINEトップへ <ArrowIcon /></a>
        </section>
      </main>
      <Footer currentPage="privacy" />
    </>
  )
}

function CommerceLegalLayout({
  currentPage,
  documentTitle,
  word,
  indexLabel,
  eyebrow,
  title,
  heroText,
  introLabel,
  introTitle,
  introText,
  children,
}) {
  useEffect(() => {
    const previousTitle = document.title
    document.title = documentTitle
    window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [documentTitle])

  return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage={currentPage} />
      <main className="company-page legal-page" id="main">
        <section className="company-page__hero legal-page__hero">
          <div className="company-page__word" aria-hidden="true">{word}</div>
          <div className="company-page__hero-inner reveal">
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{heroText}</p>
          </div>
          <div className="company-page__index" aria-hidden="true"><span>DL</span><span>{indexLabel}</span><span>JPN</span></div>
        </section>

        <section className="legal-page__content section" aria-labelledby={`${currentPage}-title`}>
          <header className="legal-page__intro reveal">
            <p>{introLabel}</p>
            <h2 id={`${currentPage}-title`}>{introTitle}</h2>
            <p>{introText}</p>
          </header>
          <div className="legal-page__sections">{children}</div>
          <a className="company-page__back text-link" href={homePath}>DUST LINEトップへ <ArrowIcon /></a>
        </section>
      </main>
      <Footer currentPage={currentPage} />
    </>
  )
}

function CommercialDisclosurePage() {
  return (
    <CommerceLegalLayout
      currentPage="commercial-disclosure"
      documentTitle="特定商取引法に基づく表記 | DUST LINE"
      word="COMMERCE"
      indexLabel="LEGAL"
      eyebrow="DUST LINE / COMMERCE DISCLOSURE"
      title={<>特定商取引法に<br />基づく表記</>}
      heroText="DUST LINEが直接販売するデジタル雑誌について、販売条件とお問い合わせ先をご案内します。"
      introLabel="COMMERCIAL DISCLOSURE"
      introTitle="販売条件を、購入前に明確に。"
      introText="本ページは、DUST LINE公式サイトで提供するデジタル雑誌の販売条件をまとめたものです。外部サービスで販売される商品には、各サービスの表示と規約が適用されます。"
    >
      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>01</span><h3>販売事業者</h3></div>
        <div className="legal-block__body">
          <dl className="legal-facts">
            <div><dt>販売事業者</dt><dd>DUST LINE</dd></div>
            <div><dt>運営責任者</dt><dd>小長谷一行</dd></div>
            <div><dt>所在地</dt><dd><address>〒421-3115 静岡県静岡市清水区由比西倉澤838-2</address></dd></div>
            <div><dt>電話番号</dt><dd><a href="tel:+815017850018">050-1785-0018</a></dd></div>
            <div><dt>メール</dt><dd><a href={`mailto:${supportEmail}`}>{supportEmail}</a></dd></div>
            <div><dt>Webサイト</dt><dd><a href="https://dustline.jp">https://dustline.jp</a></dd></div>
          </dl>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>02</span><h3>商品と販売価格</h3></div>
        <div className="legal-block__body">
          <p>DUST LINEは、オフロード／アドベンチャーバイクを中心とする季刊デジタル雑誌です。創刊号は{firstIssue.releaseDateLabel}に公開し、無料会員登録でお読みいただけます。第2号以降は各号1,480円（税込・日本円）で販売します。</p>
          <p>有料号は各号単品で販売し、自動更新による定期課金は行いません。購入した号は、原則として閲覧期限を設けず、無期限で閲覧できます。個別の商品名、収録内容その他の条件は、各号の商品ページおよび購入内容の最終確認画面に表示します。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>03</span><h3>商品代金以外の費用</h3></div>
        <div className="legal-block__body">
          <p>当サイトの閲覧、会員登録、購入手続き、デジタル雑誌の閲覧に必要なインターネット接続料金および通信料金は、利用者の負担となります。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>04</span><h3>支払方法と支払時期</h3></div>
        <div className="legal-block__body">
          <p>クレジットカード決済に対応しています。利用できる決済方法はStripeの決済画面に表示します。支払時期は、注文内容を確認して購入を確定した時点です。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>05</span><h3>提供時期と提供方法</h3></div>
        <div className="legal-block__body">
          <p>有料号は、決済完了後、購入に使用したDUST LINE会員アカウントのマイライブラリへ閲覧権限を付与します。利用には無料会員登録とメールアドレスの確認が必要です。</p>
          <p>システム障害などにより反映が遅れた場合は、購入時のメールアドレスからお問い合わせください。詳しくは<a href={digitalDeliveryPagePath}>デジタル商品の提供条件</a>をご確認ください。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>06</span><h3>返品・キャンセル</h3></div>
        <div className="legal-block__body">
          <p>デジタル商品の性質上、閲覧権限の付与後は、利用者都合による返品・キャンセルを受け付けていません。ただし、重複決済、当サイトの責めに帰すべき事情により商品を閲覧できない場合などは、確認のうえ返金その他の対応を行います。</p>
          <p>適用条件と手続きは<a href={refundPolicyPagePath}>返金・キャンセルポリシー</a>をご確認ください。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>07</span><h3>申込期限・販売数量</h3></div>
        <div className="legal-block__body">
          <p>販売期間、数量制限、割引その他の条件がある場合は、各商品ページおよび購入内容の最終確認画面に表示します。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>08</span><h3>お問い合わせ</h3></div>
        <div className="legal-block__body">
          <p>購入、閲覧、返金に関するお問い合わせは、<a href={`mailto:${supportEmail}`}>{supportEmail}</a>または<a href="tel:+815017850018">050-1785-0018</a>までご連絡ください。</p>
          <p className="legal-block__date">制定日：2026年8月15日</p>
        </div>
      </section>
    </CommerceLegalLayout>
  )
}

function RefundPolicyPage() {
  return (
    <CommerceLegalLayout
      currentPage="refund-policy"
      documentTitle="返金・キャンセルポリシー | DUST LINE"
      word="REFUND"
      indexLabel="POLICY"
      eyebrow="DUST LINE / REFUND POLICY"
      title={<>返金・キャンセル<br />ポリシー</>}
      heroText="デジタル雑誌の性質と購入者保護の両方を踏まえ、対応条件を明確にします。"
      introLabel="REFUND & CANCELLATION"
      introTitle="困ったときの判断を、曖昧にしない。"
      introText="本ポリシーは、DUST LINE公式サイトで直接販売する有料デジタル雑誌に適用します。外部サービスで購入した商品は、購入先の規約と手続きが適用されます。"
    >
      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>01</span><h3>購入後のキャンセル</h3></div>
        <div className="legal-block__body">
          <p>デジタル商品の性質上、購入完了後に閲覧権限が付与された商品について、利用者都合による返品、交換、キャンセルは受け付けていません。購入確定前に、対象号、価格、会員アカウントをご確認ください。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>02</span><h3>返金を検討する場合</h3></div>
        <div className="legal-block__body">
          <p>次の場合は、決済記録と閲覧権限の状況を確認し、返金、重複分の取消し、閲覧権限の再付与その他の適切な対応を行います。</p>
          <ul>
            <li>同一の注文について重複して決済された場合</li>
            <li>表示された金額と実際の請求額が異なる場合</li>
            <li>当サイトのシステム上の問題により、購入した商品を閲覧できない状態が解消しない場合</li>
            <li>法令上、返金その他の対応が必要となる場合</li>
          </ul>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>03</span><h3>お問い合わせ方法</h3></div>
        <div className="legal-block__body">
          <p>会員登録の解約やメールの配信停止は、<a href={membershipPath}>メール配信設定・退会</a>からお手続きください。</p>
          <p><a href={`mailto:${supportEmail}`}>{supportEmail}</a>へ、購入に使用したメールアドレス、対象号、購入日、発生している問題をご連絡ください。パスワード、認証コード、カード番号全桁、セキュリティコードは送信しないでください。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>04</span><h3>返金方法と時期</h3></div>
        <div className="legal-block__body">
          <p>返金が適当と判断した場合は、原則として購入時の決済方法を通じて処理します。返金がカード明細などへ反映される時期は、決済事業者やカード発行会社により異なります。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>05</span><h3>イベント参加費</h3></div>
        <div className="legal-block__body">
          <p>現在、DUST LINE公式サイトでは有料イベントの申込みを受け付けていません。将来、有料イベントを実施する場合は、開催中止、参加者都合のキャンセル、返金期限などを各イベントページと申込最終確認画面に表示します。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>06</span><h3>お問い合わせ</h3></div>
        <div className="legal-block__body">
          <p>メール：<a href={`mailto:${supportEmail}`}>{supportEmail}</a><br />電話：<a href="tel:+815017850018">050-1785-0018</a></p>
          <p className="legal-block__date">制定日：2026年8月15日</p>
        </div>
      </section>
    </CommerceLegalLayout>
  )
}

function DigitalDeliveryPage() {
  return (
    <CommerceLegalLayout
      currentPage="digital-delivery"
      documentTitle="デジタル商品の提供条件 | DUST LINE"
      word="DELIVERY"
      indexLabel="DIGITAL"
      eyebrow="DUST LINE / DIGITAL DELIVERY"
      title={<>デジタル商品の<br />提供条件</>}
      heroText="購入から閲覧までの流れと、必要な環境を事前にご案内します。"
      introLabel="DIGITAL FULFILLMENT"
      introTitle="買ったあと、迷わず読めるように。"
      introText="本ページは、DUST LINE公式サイトで直接提供するデジタル雑誌の閲覧条件をまとめたものです。"
    >
      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>01</span><h3>提供する商品</h3></div>
        <div className="legal-block__body">
          <p>DUST LINEは、Webブラウザから閲覧する季刊デジタル雑誌です。有料号は各号1,480円（税込）の単品販売で、自動更新による定期課金は行いません。各号の収録内容と公開日は、商品ページと購入内容の最終確認画面に表示します。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>02</span><h3>会員アカウント</h3></div>
        <div className="legal-block__body">
          <p>閲覧にはDUST LINEの無料会員登録とメールアドレスの確認が必要です。購入時と同じ会員アカウントでログインし、マイライブラリから対象号を開いてください。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>03</span><h3>提供時期</h3></div>
        <div className="legal-block__body">
          <p>販売中の号は、決済完了後に閲覧権限を付与します。予約商品または公開日前の商品は、商品ページに表示した公開日時以降に閲覧できます。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>04</span><h3>必要な利用環境</h3></div>
        <div className="legal-block__body">
          <p>インターネットへ接続できる端末と、セキュリティ更新が提供されている一般的なWebブラウザが必要です。通信料金は利用者の負担となります。</p>
          <p>端末、ブラウザ、通信環境によっては表示に時間がかかる場合があります。購入前に、無料公開中の創刊号が利用予定の環境で閲覧できることをご確認ください。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>05</span><h3>閲覧と保存</h3></div>
        <div className="legal-block__body">
          <p>購入した号は、原則として閲覧期限を設けず、無期限で閲覧できます。ただし、法令、権利処理、サービス終了その他やむを得ない事情により提供条件を変更する場合は、当サイトまたは登録メールアドレスへの連絡により事前にご案内します。</p>
          <p>ダウンロードやオフライン閲覧は、各号の商品ページに提供の記載がある場合に限ります。表示がない機能は提供を保証していません。</p>
          <p>会員アカウント、閲覧URL、誌面データを第三者と共有したり、誌面を無断で転載・再配布したりすることはできません。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>06</span><h3>閲覧できない場合</h3></div>
        <div className="legal-block__body">
          <p>ログイン状態、購入に使用したメールアドレス、対象号、通信環境をご確認ください。解決しない場合は、パスワードや認証コードを記載せず、<a href={`mailto:${supportEmail}`}>{supportEmail}</a>へご連絡ください。</p>
          <p>当サイト側の問題により閲覧できない状態が解消しない場合は、<a href={refundPolicyPagePath}>返金・キャンセルポリシー</a>に基づき対応します。</p>
        </div>
      </section>

      <section className="legal-block reveal">
        <div className="legal-block__heading"><span>07</span><h3>お問い合わせ</h3></div>
        <div className="legal-block__body">
          <p>メール：<a href={`mailto:${supportEmail}`}>{supportEmail}</a><br />電話：<a href="tel:+815017850018">050-1785-0018</a></p>
          <p className="legal-block__date">制定日：2026年8月15日</p>
        </div>
      </section>
    </CommerceLegalLayout>
  )
}

function Footer({ currentPage = null }) {
  const subpage = Boolean(currentPage)
  const sectionHref = (id) => subpage ? `${homePath}#${id}` : `#${id}`

  return (
    <footer className="footer">
      <div className="footer__brand">
        <div className="footer__logo-frame">
          <img className="footer__logo" src={assetPath('dust-line-logo.webp')} alt="DUST LINE" loading="lazy" decoding="async" />
        </div>
        <small>ADVENTURE MOTORCYCLE JOURNAL</small>
      </div>
      <div className="footer__links">
        <a href={`${homePath}articles/issue-01/`} aria-current={currentPage === 'issue-digests' ? 'page' : undefined}>創刊号ダイジェスト</a>
        <a href={travelPagePath} aria-current={currentPage === 'travel' ? 'page' : undefined}>Travel</a>
        <a href={`${homePath}gear/`} aria-current={currentPage === 'gear' ? 'page' : undefined}>ツーリング装備</a>
        <a href={buildPagePath} aria-current={currentPage === 'build' ? 'page' : undefined}>Build</a>
        <a href={garagePagePath} aria-current={currentPage === 'garage' ? 'page' : undefined}>Garage</a>
        <a href={partsPagePath} aria-current={currentPage === 'parts' ? 'page' : undefined}>Parts</a>
        <a href={paintPagePath} aria-current={currentPage === 'paint' ? 'page' : undefined}>Paint</a>
        <a href={magazinePagePath} aria-current={currentPage === 'magazine' ? 'page' : undefined}>Magazine</a>
        <a href={shopsPagePath} aria-current={currentPage === 'shops' ? 'page' : undefined}>ショップ紹介</a>
        <a href={issue02ProductPagePath} aria-current={currentPage === 'issue-02-product' ? 'page' : undefined}>第2号 商品情報</a>
        <a href={homeNewsPath}>NEWS</a>
        <a href={libraryPagePath} aria-current={currentPage === 'member' ? 'page' : undefined}>Library</a>
        <a href={goodsPagePath} aria-current={currentPage === 'goods' ? 'page' : undefined}>Goods</a>
        <a href={suzuriShopUrl} target="_blank" rel="noreferrer">Shop</a>
        <a href={companyPagePath} aria-current={currentPage === 'company' ? 'page' : undefined}>Company</a>
        <a href={advertisePagePath} aria-current={currentPage === 'advertise' ? 'page' : undefined}>広告募集</a>
        <a href={`${homePath}magazine/print/`}>紙版の入手方法</a>
          <a href={stockistPagePath} aria-current={currentPage === 'stockists' ? 'page' : undefined}>取扱店募集</a>
        <a href={contactFormUrl} aria-current={currentPage === 'contact' ? 'page' : undefined}>お問い合わせ</a>
        <a href={membershipPath}>メール配信設定・退会</a>
        <a href={officialXUrl} target="_blank" rel="noreferrer" aria-label="DUST LINE公式X">Official X</a>
        <a href={privacyPagePath} aria-current={currentPage === 'privacy' ? 'page' : undefined}>プライバシー・免責事項</a>
        <a href={commercialDisclosurePagePath} aria-current={currentPage === 'commercial-disclosure' ? 'page' : undefined}>特定商取引法に基づく表記</a>
        <a href={refundPolicyPagePath} aria-current={currentPage === 'refund-policy' ? 'page' : undefined}>返金・キャンセル</a>
        <a href={digitalDeliveryPagePath} aria-current={currentPage === 'digital-delivery' ? 'page' : undefined}>デジタル提供条件</a>
      </div>
      <p>© 2026 DUST LINE. ALL RIGHTS RESERVED.</p>
    </footer>
  )
}

function App() {
  useEffect(() => {
    // Deep links from the home page can arrive before React mounts the section.
    const sectionId = window.location.hash.slice(1)
    if (sectionId) {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'instant' })
    }
    const elements = document.querySelectorAll('.reveal')
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal--visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12 })
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  const pathname = window.location.pathname === '/'
    ? '/'
    : `${window.location.pathname.replace(/\/+$/, '')}/`
  if (pathname === contactFormUrl || (pathname === '/' && new URLSearchParams(window.location.search).get('page') === 'contact')) {
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="contact" />
        <ContactPage privacyPath={privacyPagePath} />
        <Footer currentPage="contact" />
      </>
    )
  }
  const issue01Digest = issue01Digests.find((item) => pathname === item.path
    || (pathname === '/' && new URLSearchParams(window.location.search).get('article') === item.slug))
  const isDigestIndex = pathname === '/articles/issue-01/'
    || (pathname === '/' && new URLSearchParams(window.location.search).get('page') === 'issue-01-digests')
  if (issue01Digest || isDigestIndex) return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="issue-digests" />
      {issue01Digest ? <Issue01DigestArticle article={issue01Digest} assetPath={assetPath} basePath={homePath} /> : <Issue01DigestIndex assetPath={assetPath} basePath={homePath} />}
      <Footer currentPage="issue-digests" />
    </>
  )
  const gearGuide = gearGuides.find((guide) => pathname === guide.path
    || (pathname === '/' && new URLSearchParams(window.location.search).get('article') === guide.slug))
  if (gearGuide) return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="gear" />
      <GearGuideArticle guide={gearGuide} assetPath={assetPath} basePath={homePath} />
      <Footer currentPage="gear" />
    </>
  )
  const routeArticle = {
    [underGuardArticlePath]: underGuardLaunch.slug,
    '/articles/michinoku-adventure-rally/': 'michinoku-adventure-rally',
    '/articles/hokkaido-1190/': 'hokkaido-1190',
    '/articles/ktm-990-adv-s/': 'ktm-990-adv-s',
    '/articles/world-trip/': 'world-trip',
    '/articles/machine-file-001/': 'machine-file-001',
  }[pathname]
  const article = routeArticle || new URLSearchParams(window.location.search).get('article')
  if (article === underGuardLaunch.slug) return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="parts" />
      <DjebelUnderGuardArticle
        assetPath={assetPath}
        contactUrl={underGuardContactUrl}
        brandPath={guardFactoryPath}
        productPath={guardFactoryProductPath(underGuardLaunch.slug, homePath)}
      />
      <Footer currentPage="parts" />
    </>
  )
  if (article === 'michinoku-adventure-rally') return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="travel" />
      <MichinokuRallyArticle assetPath={assetPath} />
      <Footer currentPage="travel" />
    </>
  )
  if (article === 'hokkaido-1190') return <HokkaidoArticle assetPath={assetPath} />
  if (article === 'ktm-990-adv-s') return <Ktm990Article assetPath={assetPath} />
  if (article === 'world-trip') return <WorldTripArticle assetPath={assetPath} />
  if (article === 'machine-file-001') return <MachineFileArticle assetPath={assetPath} />

  const productSlug = guardFactoryProducts.find((product) => (
    pathname === guardFactoryProductPath(product.slug, homePath)
    || (pathname === '/' && new URLSearchParams(window.location.search).get('page') === product.slug)
  ))?.slug
  if (productSlug) {
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="parts" />
        <GuardFactoryProductPage
          slug={productSlug}
          assetPath={assetPath}
          basePath={homePath}
          contactUrl={productSlug === underGuardLaunch.slug ? underGuardContactUrl : partsContactUrl}
        />
        <Footer currentPage="parts" />
      </>
    )
  }

  const routePage = {
    '/gear/': 'gear',
    '/company/': 'company',
    '/goods/': 'goods',
    '/advertise/': 'advertise',
    '/stockists/': 'stockists',
    '/parts/f450gs/': 'f450-guide',
    '/paint/examples/': 'finish-gallery',
    '/magazine/print/': 'print-guide',
    '/privacy/': 'privacy',
    '/commercial-disclosure/': 'commercial-disclosure',
    '/refund-policy/': 'refund-policy',
    '/digital-delivery/': 'digital-delivery',
    '/magazine/issue-02/': 'issue-02-product',
    '/news/issue-01-release-delay/': 'issue-01-delay',
    '/parts/': 'parts',
    '/guard-factory/': 'guard-factory',
    '/shops/': 'shops',
    '/shops/motorrad-shizuoka/': 'shop-motorrad-shizuoka',
    '/shops/hotel-az/': 'shop-hotel-az',
    '/paint/': 'paint',
    '/offroad-bike-magazine/': 'magazine',
    '/account/signup/': 'member-signup',
    '/account/login/': 'member-login',
    '/account/verify/': 'member-verify',
    '/account/reset-password/': 'member-reset',
    '/library/': 'member-library',
  }[pathname]
  const isIssueRoute = pathname.startsWith('/issues/')
  const page = isIssueRoute ? 'member-issue' : (routePage || new URLSearchParams(window.location.search).get('page'))
  if (page === 'company') return <CompanyPage />
  if (page === 'goods') return <GoodsPage />
  if (page === 'advertise') return <AdvertisePage />
  const guide = new Map([
    ['f450-guide', [F450Guide, 'parts']],
    ['finish-gallery', [FinishGallery, 'paint']],
    ['print-guide', [PrintGuide, 'magazine']],
  ]).get(page)
  if (guide) {
    const [Guide, section] = guide
    return <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage={section} />
      <Guide assetPath={assetPath} basePath={homePath} paintFormUrl={paintFormUrl} />
      <Footer currentPage={section} />
    </>
  }
  if (page === 'stockists') return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="stockists" />
      <StockistPage assetPath={assetPath} contactUrl={`${magazineContactUrl}&service=stockist`} magazinePath={magazinePagePath} />
      <Footer currentPage="stockists" />
    </>
  )
  if (page === 'privacy') return <PrivacyPage />
  if (page === 'commercial-disclosure') return <CommercialDisclosurePage />
  if (page === 'refund-policy') return <RefundPolicyPage />
  if (page === 'digital-delivery') return <DigitalDeliveryPage />
  if (page === 'gear') return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header currentPage="gear" />
      <TouringGearPage assetPath={assetPath} basePath={homePath} />
      <Footer currentPage="gear" />
    </>
  )
  if (page === 'shops' || page === 'shop-motorrad-shizuoka' || page === 'shop-hotel-az') {
    const ShopPage = page === 'shops' ? ShopIndexPage : page === 'shop-hotel-az' ? HotelAzPage : MotorradShizuokaPage
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="shops" />
        <ShopPage assetPath={assetPath} basePath={homePath} />
        <Footer currentPage="shops" />
      </>
    )
  }
  if (page === 'issue-01-delay') {
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="issue-01-delay" />
        <ReleaseDelayNoticePage
          coverSrc={assetPath('cover-issue-01-r1200gs.webp')}
          magazinePath={magazinePagePath}
          officialXUrl={officialXUrl}
        />
        <Footer currentPage="issue-01-delay" />
      </>
    )
  }
  if (page === 'guard-factory') {
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="parts" />
        <GuardFactoryStory
          assetPath={assetPath}
          partsPath={partsPagePath}
          articlePath={underGuardArticlePath}
          worldTripPath={`${homePath}articles/world-trip/`}
          requestUrl={`${partsContactUrl}&service=development`}
        />
        <Footer currentPage="parts" />
      </>
    )
  }
  if (page === 'parts') {
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="parts" />
        <PartsPage assetPath={assetPath} basePath={homePath} contactUrl={partsContactUrl} officialXUrl={officialXUrl} />
        <Footer currentPage="parts" />
      </>
    )
  }
  if (page === 'issue-02-product') {
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="magazine" />
        <Issue02ProductPage
          assetPath={assetPath}
          signupPath={signupPagePath}
          magazinePath={magazinePagePath}
          hotelAzPath={`${homePath}shops/hotel-az/`}
          commercialDisclosurePath={commercialDisclosurePagePath}
          refundPolicyPath={refundPolicyPagePath}
          digitalDeliveryPath={digitalDeliveryPagePath}
          contactUrl={magazineContactUrl}
        />
        <Footer currentPage="issue-02-product" />
      </>
    )
  }
  if (page?.startsWith('member-')) {
    const memberView = page.replace('member-', '')
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="member" />
        <MemberPage
          view={memberView}
          assetPath={assetPath}
          issueSlug={isIssueRoute ? getIssueSlug(pathname) : firstIssue.slug}
        />
        <Footer currentPage="member" />
      </>
    )
  }
  if (page === 'magazine') {
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="magazine" />
        <OffroadMagazinePage
          stockistPath={stockistPagePath}
          assetPath={assetPath}
          signupPath={signupPagePath}
          libraryPath={libraryPagePath}
          issue02Path={issue02ProductPagePath}
        />
        <Footer currentPage="magazine" />
      </>
    )
  }
  if (page === 'paint') {
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage="paint" />
        <PaintPricePage formUrl={paintFormUrl} />
        <Footer currentPage="paint" />
      </>
    )
  }

  const category = {
    '/travel/': 'travel',
    '/build/': 'machines',
    '/garage/': 'garage',
  }[pathname]
  if (category) {
    const currentPage = category === 'machines' ? 'build' : category
    return (
      <>
        <a className="skip-link" href="#main">本文へ移動</a>
        <Header currentPage={currentPage} />
        <CategoryPage category={category} assetPath={assetPath} />
        <Footer currentPage={currentPage} />
      </>
    )
  }

  return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <Header />
      <main id="main" className="home-page">
        <Hero />
        <HomeShortcuts />
        <HomeNews />
        <FeaturedStory />
        <StoryGrid />
        <GarageServices />
        <Issue />
        <LineCommunity assetPath={assetPath} />
      </main>
      <Footer />
    </>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <AnalyticsConsent />
  </StrictMode>,
)
