import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { guardFactoryProducts, guardFactoryProductPath, productTitle } from '../src/guard-factory-products.js'
import { getPartsReservationConfig } from '../src/lib/parts-reservation-config.js'
import { productDescription, productSchema } from '../scripts/product-seo.mjs'

const product = (slug) => guardFactoryProducts.find((item) => item.slug === slug)

test('sitemap lists public sales and enquiry pages without exposing the reader', async () => {
  const xml = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8')
  const paths = [...xml.matchAll(/<loc>https:\/\/dustline\.jp([^<]+)<\/loc>/g)].map((m) => m[1])
  assert.equal(new Set(paths).size, paths.length)
  for (const path of ['/magazine/issue-02/', '/contact/', '/paint/',
    ...guardFactoryProducts.map(({ slug }) => guardFactoryProductPath(slug))]) {
    assert.ok(paths.includes(path), path)
  }
  assert.equal(paths.some((path) => /^\/(?:issues|library|account|auth)\//.test(path)), false)
})

test('reservation metadata distinguishes the Djebel launch from provisional F 450 GS reservations', () => {
  const guard = product('djebel250-under-guard')
  assert.match(productTitle(guard), /ジェベル250.*SJ45A.*アルミ6mm/)
  assert.match(productDescription(guard, false), /税込14,800円。販売予約受付中/)
  const radiator = product('f450gs-radiator-guard')
  assert.match(productDescription(radiator, true), /無料仮予約受付中/)
  assert.doesNotMatch(productDescription(radiator, false), /仮予約受付中/)
  assert.doesNotMatch(productDescription(product('f450gs-indicator-guard'), true), /仮予約受付中/)
})

test('prerender and client require the same complete reservation setup', () => {
  const config = {
    VITE_SUPABASE_URL: 'https://example.org/',
    VITE_SUPABASE_ANON_KEY: 'public',
    VITE_PARTS_RESERVATION_TURNSTILE_SITE_KEY: 'site',
    VITE_PARTS_RESERVATIONS_ENABLED: 'true',
  }
  assert.equal(getPartsReservationConfig(config).enabled, true)
  for (const key of Object.keys(config)) {
    assert.equal(getPartsReservationConfig({ ...config, [key]: ' ' }).enabled, false)
  }
})

test('each structured offer reflects a displayed price and ASIN, without claiming stock', () => {
  for (const item of guardFactoryProducts) {
    const schema = productSchema(item, 'https://dustline.jp' + guardFactoryProductPath(item.slug), 'cover.webp')
    if (!item.amazonOffers?.length) {
      assert.equal(schema, null, item.slug)
      continue
    }
    assert.equal(schema.offers.length, item.amazonOffers.length)
    for (const { asin, priceLabel } of item.amazonOffers) {
      const offer = schema.offers.find((o) => o.url === 'https://www.amazon.co.jp/dp/' + asin)
      assert.equal(offer.priceCurrency, 'JPY')
      assert.equal(offer.price.toLocaleString('ja-JP') + '円', priceLabel)
      assert.equal(offer.availability, undefined)
    }
  }
  assert.throws(() => productSchema({ amazonOffers: [{ priceLabel: '未定' }] }), /Invalid offer price/)
})
