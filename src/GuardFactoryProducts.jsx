import { trackAnalyticsEvent } from './lib/analytics'
import { useEffect, useState } from 'react'
import { productStatus, productTitle, guardFactoryProducts, guardFactoryProductPath, guardFactoryPhotoPath, guardFactoryAmazonUrl } from './guard-factory-products'
import PartsReservationForm, { canReservePart } from './PartsReservationForm'
import './guard-factory.css'

export function GuardFactoryLogo({ assetPath }) {
  return <img className="gf-logo" src={assetPath('parts/guard-factory/guard-factory-logo.webp')} width="1000" height="487" alt="Guard Factory — GIVE FORM TO IDEAS" decoding="async" />
}

function ProductPhoto({ photo, assetPath, sizes, eager = false, ...props }) {
  const largeWidth = photo.width || 1280
  const image = <img
    src={assetPath(guardFactoryPhotoPath(photo.name, largeWidth))}
    srcSet={`${assetPath(guardFactoryPhotoPath(photo.name, 640))} 640w, ${assetPath(guardFactoryPhotoPath(photo.name, largeWidth))} ${largeWidth}w`}
    sizes={sizes} width={photo.width || 1280} height={photo.height || 960} alt={photo.alt}
    loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" {...props}
  />
  if (photo.rotationDeg == null) return image
  // Rotate the actual cutout as one layer; fit its full rotated bounds in a 4:3 frame.
  const aspect = (photo.width || 1280) / (photo.height || 960)
  const height = Math.min(1, (4 / 3) / aspect)
  const width = height * aspect
  const radians = photo.rotationDeg * Math.PI / 180
  const rotatedWidth = Math.abs(width * Math.cos(radians)) + Math.abs(height * Math.sin(radians))
  const rotatedHeight = Math.abs(width * Math.sin(radians)) + Math.abs(height * Math.cos(radians))
  const scale = photo.framing?.scale ?? .9 * Math.min((4 / 3) / rotatedWidth, 1 / rotatedHeight)
  return <picture className="gf-cutout-frame" style={{ '--photo-turn': `${photo.rotationDeg}deg`, '--photo-scale': scale, '--photo-x': `${photo.framing?.x || 0}%`, '--photo-y': `${photo.framing?.y || 0}%` }}>{image}</picture>
}

function PendingPhoto() {
  return <div className="gf-photo-pending"><p>PRODUCT PHOTO</p><span>商品画像は準備中です。</span></div>
}

export function AmazonPurchaseLinks({ product }) {
  if (!product.amazonOffers?.length) return null
  return <div className="gf-amazon" role="group" aria-label={`${product.name}をAmazonで購入`}>
    <p className="gf-amazon__label">Amazonで購入</p>
    {product.amazonOffers.map((offer) => <a className="gf-amazon__link" key={offer.asin} onClick={() => trackAnalyticsEvent('amazon_product_click', product.slug)} href={guardFactoryAmazonUrl(offer.asin)} target="_blank" rel="noopener noreferrer" aria-label={`${product.name} ${offer.label} ${offer.priceLabel}をAmazonで購入（別タブで開きます）`}>
      <span>{offer.label}</span><strong>{offer.priceLabel} <span aria-hidden="true">↗</span></strong>
    </a>)}
  </div>
}

export function GuardFactoryLineup({ assetPath, basePath, collection = 'djebel250' }) {
  const isCad = collection === 'f450gs'
  const isFabrication = collection === 'fabrication'
  const isOutdoor = collection === 'outdoor'
  const products = guardFactoryProducts.filter((product) => product.collection === collection)
  const hasAmazonOffers = products.some((product) => product.amazonOffers?.length)
  const sectionId = isCad ? 'lineup' : isFabrication ? 'fabrication' : isOutdoor ? 'outdoor' : 'guard-factory'
  const compactHeading = isFabrication || isOutdoor
  const collectionLabel = isOutdoor ? 'アウトドア用品' : isFabrication ? '加工用パーツ' : isCad ? 'BMW F 450 GS' : 'ジェベル250'
  return (
    <section className={`gf-lineup${isCad ? ' gf-lineup--cad' : ''}`} id={sectionId} aria-labelledby={compactHeading ? undefined : `${sectionId}-title`} aria-label={compactHeading ? collectionLabel : undefined} tabIndex={-1}>
      {!compactHeading && <header className="gf-lineup__head reveal">
        <div><p className="gf-eyebrow">GUARD FACTORY / {isCad ? 'BMW F 450 GS' : 'DJEBEL 250'}</p><h2 id={`${sectionId}-title`}>{isCad ? <>F 450 GSに、<br />{products.length}つのガード。</> : <>ジェベル250に、<br />{products.length}つのガード。</>}</h2></div>
        <div className="gf-lineup__brand"><GuardFactoryLogo assetPath={assetPath} /><p>{isCad ? <>実車で適合を確認した{products.length}製品の価格と受付状況をご案内します。<br /><a className="gf-text-link" href={basePath + 'parts/f450gs/'}>F450GSのガードを装着位置で選ぶ →</a></> : <>ガードファクトリーの製品情報と実画像。<br />仕様・適合条件を、商品ごとにご案内します。</>}</p></div>
      </header>}
      <nav className="gf-lineup__navigation" aria-label={`${collectionLabel}の商品一覧から移動`}>
        <a href="#parts-models">{isOutdoor ? 'カテゴリを選び直す' : '車種を選び直す'} <span aria-hidden="true">↑</span></a>
        <a href="#parts-products">全{guardFactoryProducts.length}商品を見る <span aria-hidden="true">↑</span></a>
      </nav>
      <div className="gf-lineup__products">
        {products.map((product, index) => (
          <article className="gf-card reveal" key={product.slug}>
            <a className={`gf-card__photo${product.photoTreatment === 'cutout' ? ' gf-card__photo--cutout' : ''}`} href={guardFactoryProductPath(product.slug, basePath)} aria-label={`${product.name}の詳細を見る`}>
              {product.photos.length ? <ProductPhoto photo={product.photos[0]} assetPath={assetPath} sizes="(max-width: 760px) calc(100vw - 40px), 44vw" /> : <PendingPhoto />}
              {isCad && <span className="gf-card__cad-label">{product.photos[0]?.imageLabel ?? (product.imageKind === 'photo' ? '実物写真 / 開発中' : 'CAD / 開発イメージ')}</span>}
              <span aria-hidden="true">0{index + 1} / VIEW PRODUCT →</span>
            </a>
            <div className="gf-card__body">
              <p className="gf-eyebrow">{product.category}</p>
              <h3><a href={guardFactoryProductPath(product.slug, basePath)}>{product.shortName}</a></h3>
              <p>{product.summary}</p>
              <div className="gf-card__foot"><p><strong>{product.priceLabel}</strong><span>{product.priceNote}</span></p><span className="gf-status">{productStatus(product, canReservePart(product))}</span></div>
              <AmazonPurchaseLinks product={product} />
              {product.shippingEstimate && <p>発送予定：{product.shippingEstimate}<br />製作状況により変更になる場合があります。</p>}
              <div className="gf-card__actions">
                <a className="gf-text-link" href={guardFactoryProductPath(product.slug, basePath)}>{product.amazonOffers?.length && isCad ? '装着写真・仕様を見る' : isCad ? product.imageKind === 'photo' ? '実物写真・開発情報を見る' : 'CAD画像・開発情報を見る' : '仕様・商品情報を見る'} <span aria-hidden="true">→</span></a>
                {canReservePart(product) && <a className="gf-text-link gf-card__reserve" href={`${guardFactoryProductPath(product.slug, basePath)}#gf-reservation`}>無料仮予約へ <span aria-hidden="true">→</span></a>}
              </div>
              {product.service && <p className="gf-card__service">加工依頼：{product.service.priceLabel}<br />{product.service.includes}</p>}
            </div>
          </article>
        ))}
      </div>
      <p className="gf-lineup__note">{hasAmazonOffers ? 'Amazon掲載商品の最新価格・在庫・配送条件は、リンク先でご確認ください。' : isOutdoor ? 'ご購入希望・在庫・発送時期は、お問い合わせください。' : <>{isCad && <>開発中の形状・色・販売仕様は変更する場合があります。<br /></>}{isCad ? '販売開始日・在庫と、発送予定の記載がない商品の納期は確認中です。' : '販売開始日・在庫・納期は確認中です。'}購入先は販売開始後にご案内します。</>}</p>
    </section>
  )
}

function ProductGallery({ product, assetPath }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [imageFailed, setImageFailed] = useState(false)
  const activePhoto = product.photos[activeIndex]
  return (
    <div className={`gf-gallery${product.portraitPhoto ? ' gf-gallery--portrait' : ''}${product.photoTreatment === 'cutout' ? ' gf-gallery--cutout' : ''}`}>
      {product.development && <p className="gf-gallery__cad-label">{activePhoto?.imageLabel ?? (product.imageKind === 'photo' ? '実物写真 / 開発中' : 'CAD / 開発イメージ')} <span>{product.imageRevision}</span></p>}
      {activePhoto ? <figure className="gf-gallery__main">
        <ProductPhoto photo={activePhoto} assetPath={assetPath} sizes="(max-width: 900px) calc(100vw - 40px), 53vw" eager onError={() => setImageFailed(true)} onLoad={() => setImageFailed(false)} />
        {imageFailed && <p role="status">画像を読み込めませんでした。{product.photos.length > 1 ? '別の画像を選ぶか、ページを再読み込みしてください。' : 'ページを再読み込みしてください。'}</p>}
        <figcaption id="gf-photo-caption" aria-live="polite">{activePhoto.caption}</figcaption>
      </figure> : <PendingPhoto />}
      {product.photos.length > 1 && <div className="gf-gallery__thumbs" role="group" aria-label={product.imageKind === 'cad' ? 'CAD画像を選択' : '商品画像を選択'}>
        {product.photos.map((photo, index) => (
          <button type="button" key={photo.name} aria-pressed={activeIndex === index} aria-label={`${index + 1}枚目：${photo.caption}`} onClick={() => { setActiveIndex(index); setImageFailed(false) }}>
            {photo.rotationDeg != null ? <ProductPhoto photo={{ ...photo, alt: '' }} assetPath={assetPath} sizes="110px" /> : <img src={assetPath(guardFactoryPhotoPath(photo.name, 640))} width="640" height={Math.round((photo.height || 960) * 640 / (photo.width || 1280))} alt="" decoding="async" />}
          </button>
        ))}
      </div>}
      <p className="gf-gallery__note">{product.galleryNote}</p>
    </div>
  )
}

export default function GuardFactoryProductPage({ slug, assetPath, basePath, contactUrl }) {
  const product = guardFactoryProducts.find((item) => item.slug === slug)
  const isOutdoor = product.collection === 'outdoor'
  const hasAmazonOffers = Boolean(product.amazonOffers?.length)
  useEffect(() => {
    const previousTitle = document.title
    document.title = productTitle(product)
    const reservationAnchor = window.location.hash === '#gf-reservation' && canReservePart(product)
    const frame = reservationAnchor ? requestAnimationFrame(() => document.getElementById('gf-reservation')?.scrollIntoView()) : null
    if (!reservationAnchor) window.scrollTo(0, 0)
    return () => { document.title = previousTitle; if (frame !== null) cancelAnimationFrame(frame) }
  }, [product])
  const relatedProducts = product.collection === 'fabrication' || isOutdoor
    ? guardFactoryProducts.filter((item) => item.collection === 'djebel250')
    : guardFactoryProducts.filter((item) => item.slug !== slug && item.collection === product.collection)
  return (
    <main className="gf-product-page" id="main">
      <div className="gf-product-shell">
        <nav className="gf-breadcrumb" aria-label="パンくずリスト"><ol><li><a href={basePath}>DUST LINE</a></li><li><a href={`${basePath}parts/`}>Parts</a></li><li aria-current="page">{product.shortName}</li></ol></nav>
        <section className="gf-product-hero" aria-labelledby="gf-product-title">
          <ProductGallery key={product.slug} product={product} assetPath={assetPath} />
          <div className="gf-product-copy">
            <GuardFactoryLogo assetPath={assetPath} />
            <a className="gf-text-link gf-story-link" href={`${basePath}guard-factory/`}>ガードファクトリーとは？ <span aria-hidden="true">→</span></a>
            <p className="gf-eyebrow">{product.category}</p>
            <h1 id="gf-product-title"><span className="gf-product-model">{product.modelLabel} </span>{product.headingParts.map((term) => <span className="gf-product-term" key={term}>{term}</span>)}</h1>
            <p className="gf-product-copy__summary">{product.summary}</p>
            <p className="gf-price"><strong>{product.priceLabel}</strong><span>{product.priceNote}</span></p>
            <div className="gf-release"><span className="gf-status">{productStatus(product, canReservePart(product))}</span><p>{hasAmazonOffers ? '最新価格・在庫・配送条件はAmazonでご確認ください。' : product.salesNote || <>{product.shippingEstimate ? <>発送予定：{product.shippingEstimate}<br />製作状況により変更になる場合があります。<br />販売開始日・在庫は確認中です。</> : '販売開始日・在庫・納期は確認中です。'}<br />購入先は販売開始後にご案内します。</>}</p></div>
            <AmazonPurchaseLinks product={product} />
            {canReservePart(product) && <a className="gf-button" href="#gf-reservation">無料で仮予約する <span aria-hidden="true">↓</span></a>}
            <a className={hasAmazonOffers ? 'gf-text-link' : 'gf-button'} href={contactUrl}>{isOutdoor ? '購入について問い合わせる' : '適合・販売について問い合わせる'} <span aria-hidden="true">→</span></a>
            <a className="gf-text-link" href="#gf-specifications">{product.compactDetails ? '製品情報を見る' : product.development ? '開発情報と確認事項を見る' : '仕様と取付条件を確認する'} <span aria-hidden="true">↓</span></a>
            {product.collection === 'f450gs' && <a className="gf-text-link" href={basePath + 'parts/f450gs/'}>F450GS用ガード5種の装着位置と価格 →</a>}
            {product.launchArticlePath && (
              <a className="gf-text-link" href={`${basePath}${product.launchArticlePath.slice(1)}`}>実走テストと予約案内を読む <span aria-hidden="true">→</span></a>
            )}
            {product.service && <a className="gf-text-link" href="#gf-fabrication-service">溶接・塗装まで依頼する <span aria-hidden="true">↓</span></a>}
          </div>
        </section>
      </div>
      <section className={`gf-specifications${product.compactDetails ? ' gf-specifications--compact' : ''}`} id="gf-specifications" aria-labelledby="gf-spec-title">
        {product.compactDetails ? <h2 id="gf-spec-title">製品情報。</h2> : <div className="gf-specifications__intro"><p className="gf-eyebrow">{product.development ? 'DEVELOPMENT DETAILS' : 'PRODUCT DETAILS'}</p><h2 id="gf-spec-title">{product.development ? '開発情報と、確認事項。' : '仕様と、取付前の確認。'}</h2><p>{product.description}</p><h3>取付について</h3><p>{product.installation}</p><p>{product.verificationNote}</p></div>}
        <dl className="gf-spec-table">
          {product.specifications ? product.specifications.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>) : <>
          <div><dt>対象車種</dt><dd>{product.fitment}<small>{product.fitmentNote}</small></dd></div>
          <div><dt>材質・板厚</dt><dd>{product.material}</dd></div>
          <div><dt>仕上げ</dt><dd>{product.finish}</dd></div>
          <div><dt>商品構成</dt><dd>{product.configuration}</dd></div>
          <div><dt>同梱品</dt><dd>{product.included}</dd></div>
          {(product.dimensions || !hasAmazonOffers) && <div><dt>重量・寸法</dt><dd>{product.dimensions || '確認中'}</dd></div>}
          <div><dt>在庫・納期</dt><dd>{hasAmazonOffers ? 'Amazonの商品ページでご確認ください。' : product.shippingEstimate ? <>在庫：確認中<br />発送予定：{product.shippingEstimate}<small>製作状況により変更になる場合があります。</small></> : '確認中'}</dd></div>
          <div><dt>保証・返品条件</dt><dd>{hasAmazonOffers ? 'Amazonの商品ページ・注文画面に記載の条件をご確認ください。' : '確認中。販売開始前にご案内します。'}</dd></div>
          </>}
        </dl>
      </section>
      <PartsReservationForm key={product.slug} product={product} basePath={basePath} contactUrl={contactUrl} />
      {product.service && <section className="gf-fabrication-service" id="gf-fabrication-service" aria-labelledby="gf-service-title">
        <div><p className="gf-eyebrow">DUST LINE GARAGE / WIDE STEP SERVICE</p><h2 id="gf-service-title">溶接から塗装まで、<br />加工を依頼する。</h2><p>{product.service.description}</p></div>
        <div><p className="gf-price"><strong>{product.service.priceLabel}</strong></p><p>{product.service.includes}</p><p>プレート単品の販売価格とは別の、左右の加工サービス料金です。</p><a className="gf-button" href={contactUrl}>ワイドステップ加工を相談する <span aria-hidden="true">→</span></a></div>
      </section>}
      <aside className="gf-related" aria-labelledby="gf-related-title"><div><p className="gf-eyebrow">ALSO FROM GUARD FACTORY</p><h2 id="gf-related-title">{product.development ? 'F 450 GSのガード。' : product.collection === 'fabrication' || isOutdoor ? 'Guard Factoryの製品。' : 'ジェベル250のガード。'}</h2><ul>{relatedProducts.map((related) => <li key={related.slug}><a className="gf-text-link" href={guardFactoryProductPath(related.slug, basePath)}>{related.name} <span aria-hidden="true">→</span></a></li>)}</ul></div><a className="gf-text-link" href={`${basePath}parts/#${isOutdoor ? 'outdoor' : product.development ? 'lineup' : product.collection === 'fabrication' ? 'fabrication' : 'guard-factory'}`}>Partsの製品一覧へ戻る <span aria-hidden="true">→</span></a></aside>
    </main>
  )
}
