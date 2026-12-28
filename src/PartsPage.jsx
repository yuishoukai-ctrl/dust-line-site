import { useEffect } from 'react'
import { GuardFactoryLineup } from './GuardFactoryProducts'
import { guardFactoryProducts } from './guard-factory-products'
import './parts-page.css'

function PartsArrow() {
  return <span className="parts-arrow" aria-hidden="true">→</span>
}

function PartsModelChooser() {
  const models = [
    { collection: 'djebel250', label: 'ジェベル250', english: 'DJEBEL 250', href: '#guard-factory', state: '左右フレーム・リアマスターはAmazonで販売中' },
    { collection: 'f450gs', label: 'BMW F 450 GS', english: 'BMW F 450 GS', href: '#lineup', state: '実車装着例・製品情報' },
    { collection: 'fabrication', label: '加工用パーツ', english: 'FABRICATION', href: '#fabrication', state: 'プレートをAmazonで販売中・加工依頼受付' },
    { collection: 'outdoor', label: 'アウトドア用品', english: 'OUTDOOR', href: '#outdoor', state: 'ステンレス焚き火台' },
  ]
  return (
    <section className="parts-models" id="parts-models" aria-labelledby="parts-models-title" tabIndex={-1}>
      <header className="parts-models__head reveal">
        <div><p>CHOOSE YOUR CATEGORY</p><h2 id="parts-models-title">車種・用途から選ぶ。</h2></div>
        <a className="parts-models__all" href="#parts-products">全{guardFactoryProducts.length}商品を見る <PartsArrow /></a>
      </header>
      <nav aria-label="車種・用途別の商品一覧へ移動">
        <ul className="parts-models__list">
          {models.map((model) => {
            const count = guardFactoryProducts.filter((product) => product.collection === model.collection).length
            return <li key={model.collection} className="reveal">
              <a className="parts-model-card" href={model.href} aria-label={`${model.label}の${count}商品を見る`}>
                <span className="parts-model-card__label">{model.english}</span>
                <strong>{model.label}</strong>
                <span className="parts-model-card__state">{count}商品 / {model.state}</span>
                <span className="parts-model-card__action">商品を見る <PartsArrow /></span>
              </a>
            </li>
          })}
        </ul>
      </nav>
      <p className="parts-models__note">車種名は掲載商品の分類です。対応する型式・年式・取付条件は、各商品ページでご確認ください。</p>
    </section>
  )
}

export default function PartsPage({ assetPath, basePath, contactUrl, officialXUrl }) {
  const f450Count = guardFactoryProducts.filter((product) => product.collection === 'f450gs').length
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Guard Factory・オリジナル部品｜DUST LINE Parts'
    if (!window.location.hash) window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [])

  return (
    <main className="parts-page" id="main">
      <section className="parts-hero" aria-labelledby="parts-title">
        <div className="parts-hero__grid" aria-hidden="true" />
        <div className="parts-hero__copy reveal">
          <p className="parts-eyebrow">DUST LINE / PARTS & FABRICATION</p>
          <p className="parts-status">GUARD FACTORY / DJEBEL 250 & F 450 GS</p>
          <h1 id="parts-title">走るための<br />部品を、<br className="parts-mobile-break" />つくる。</h1>
          <p className="parts-hero__lead">
            旅と整備の現場で感じた「ここに必要」を、形にする。Guard Factoryのジェベル250用ガード4点と、
            BMW F 450 GS向けガード{f450Count}点、ワイドステップ加工用プレート、ステンレス焚き火台を紹介します。
          </p>
          <a className="parts-button parts-button--accent" href="#parts-models">車種・用途から選ぶ <PartsArrow /></a>
          <a className="parts-text-link parts-hero__development-link" href="#lineup">BMW F 450 GSの{f450Count}商品を見る <PartsArrow /></a>
          <a className="parts-text-link parts-hero__development-link" href={`${basePath}guard-factory/`}>ガードファクトリーとは？ <PartsArrow /></a>
        </div>

        <figure className="parts-hero__media reveal">
          <img
            src={assetPath('parts/guard-factory/djebel250-frame-installed-1280.webp')}
            srcSet={`${assetPath('parts/guard-factory/djebel250-frame-installed-640.webp')} 640w, ${assetPath('parts/guard-factory/djebel250-frame-installed-1280.webp')} 1280w`}
            sizes="(max-width: 900px) calc(100vw - 40px), 46vw"
            width="1280" height="960"
            alt="Guard Factoryの右フレームガードとリアマスターシリンダーガードをジェベル250に装着した例"
            fetchPriority="high"
            decoding="async"
          />
          <figcaption><span>GUARD FACTORY / DJEBEL 250</span>右フレームガード・リアマスターシリンダーガードの装着例</figcaption>
        </figure>

        <p className="parts-hero__word" aria-hidden="true">PARTS</p>
      </section>

      <PartsModelChooser />

      <section className="parts-products" id="parts-products" aria-label="Guard Factoryの全商品" tabIndex={-1}>
        <GuardFactoryLineup assetPath={assetPath} basePath={basePath} />
        <GuardFactoryLineup assetPath={assetPath} basePath={basePath} collection="f450gs" />
        <GuardFactoryLineup assetPath={assetPath} basePath={basePath} collection="fabrication" />
        <GuardFactoryLineup assetPath={assetPath} basePath={basePath} collection="outdoor" />
      </section>

      <a className="parts-prototype" href={`${basePath}guard-factory/#rod-stand`}>
        <img src={assetPath('parts/guard-factory/rod-stand-prototype.webp')} width="1840" height="1376" alt="" loading="lazy" />
        <span><small>ガードファクトリー　開発中</small>6本用ロッドスタンド</span>
        <PartsArrow />
      </a>

      <section className="parts-notice" aria-labelledby="parts-notice-title">
        <div className="parts-notice__title reveal">
          <p>PURCHASE GUIDE</p>
          <h2 id="parts-notice-title">適合と条件は、<br />製品ごとに明記します。</h2>
        </div>
        <div className="parts-notice__body reveal">
          <p>
            対応車種・年式、材質、取付条件は各商品ページをご確認ください。Amazon掲載商品の最新価格・在庫・配送・返品条件は、リンク先でご案内します。
          </p>
          <p>
            DUST LINEはBMW MotorradおよびBMW AGとは関係のない独立した編集・製作チームです。
          </p>
          <div className="parts-notice__actions">
            <a className="parts-button parts-button--accent" href={contactUrl}>部品について問い合わせる <PartsArrow /></a>
            <a className="parts-text-link" href={officialXUrl} target="_blank" rel="noreferrer">開発情報を公式Xで見る <PartsArrow /></a>
          </div>
        </div>
      </section>
    </main>
  )
}
