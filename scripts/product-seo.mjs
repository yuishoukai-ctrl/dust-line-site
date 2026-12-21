import { guardFactoryAmazonUrl, productStatus } from '../src/guard-factory-products.js'
import { underGuardLaunch } from '../src/djebel-under-guard.js'
import { partsReservationSlugs } from '../src/lib/parts-reservation.js'

export function productDescription(product, reservationsEnabled) {
  const status = productStatus(product, reservationsEnabled && partsReservationSlugs.has(product.slug))
  if (product.slug === underGuardLaunch.slug) {
    return `${underGuardLaunch.model}用のアルミ6mmアンダーガード。半艶黒のパウダーコート仕上げで、税込${product.priceLabel}。${status}。装着写真と取付条件を確認し、予約や適合について相談できます。`
  }
  const details = `${product.summary}${product.priceLabel}（${product.priceNote}）。`
  if (product.amazonOffers?.length) return `${details}${status}。仕様と取付条件をご案内します。`
  if (product.development) return `${details}${status}。${product.fitmentNote || ''}`
  return details + (product.salesNote || status)
}

// Only describe priced listings shown on the page. Do not infer stock or turn
// provisional reservations into offers.
export function productSchema(product, canonical, image) {
  const offers = product.amazonOffers?.map(({ asin, priceLabel, label }) => ({
    '@type': 'Offer',
    name: label,
    url: guardFactoryAmazonUrl(asin),
    priceCurrency: 'JPY',
    price: Number(priceLabel.replaceAll(',', '').replace(/円$/, '')),
  }))
  if (!offers?.length) return null
  if (offers.some(({ price }) => !Number.isSafeInteger(price) || price <= 0)) {
    throw new Error(`Invalid offer price: ${product.slug}`)
  }
  return {
    '@type': 'Product',
    '@id': `${canonical}#product`,
    mainEntityOfPage: { '@id': `${canonical}#webpage` },
    name: product.name,
    image: [image],
    description: product.summary,
    brand: { '@type': 'Brand', name: 'Guard Factory' },
    offers,
  }
}
