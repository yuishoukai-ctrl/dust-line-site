import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { guardFactoryProducts, guardFactoryProductPath, productTitle } from '../src/guard-factory-products.js'
import { getPartsReservationConfig } from '../src/lib/parts-reservation-config.js'
import { productDescription, productSchema } from '../scripts/product-seo.mjs'

const product = (slug) => guardFactoryProducts.find((item) => item.slug === slug)

test('stockist page and search description keep wholesale pricing inquiry-only', async () => {
  const page = await readFile(new URL('../src/StockistPage.jsx', import.meta.url), 'utf8')
  const seo = await readFile(new URL('../scripts/prerender.mjs', import.meta.url), 'utf8')
  const description = seo.match(/path: '\/stockists\/',[^}]*?description: '([^']+)'/)?.[1]
  assert.ok(description)
  for (const text of [page, description]) {
    const copy = text.normalize('NFKC').replace(/\s+/gu, '')
    assert.match(copy, /業販価格は?(?:<strong>)?要問い合わせ/)
    assert.doesNotMatch(copy.replaceAll('店頭価格1,980円', ''), /[\d,]+円|[\d.]+掛|[\d.]+%|仕入額|完売時の差額|掛率|tradePrice/)
  }
})

test('stockist benefits show the guard, paint example and counter photos in that order', async () => {
  const page = await readFile(new URL('../src/StockistPage.jsx', import.meta.url), 'utf8')
  const photos = [...page.matchAll(/file: '([^']+)',\s+alt: '([^']+)'/g)]
  assert.equal(photos.length, 3)
  for (const [index, keyword] of ['F450GS', 'キャリパー', '第2号'].entries()) {
    const [, file, alt] = photos[index]
    assert.ok(alt.includes(keyword))
    assert.ok((await readFile(new URL('../public/images/' + file, import.meta.url))).length > 0)
  }
  assert.match(page, /src=\{assetPath\(photo\.file\)\} alt=\{photo\.alt\}/)
})

test('sitemap lists public sales and enquiry pages without exposing the reader', async () => {
  const xml = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8')
  const paths = [...xml.matchAll(/<loc>https:\/\/dustline\.jp([^<]+)<\/loc>/g)].map((m) => m[1])
  assert.equal(new Set(paths).size, paths.length)
  for (const path of ['/magazine/issue-02/', '/contact/', '/paint/', '/stockists/',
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

test('F 450 GS lists five tested guards and keeps provisional reservations only for the radiator', async () => {
  const guards = guardFactoryProducts.filter(({ collection }) => collection === 'f450gs')
  assert.equal(guards.length, 5)
  const reservable = guards.filter((item) => productDescription(item, true).includes('無料仮予約受付中'))
  assert.deepEqual(reservable.map(({ slug }) => slug).sort(), ['f450gs-radiator-guard'])
  for (const item of guards) {
    assert.match(productDescription(item, true), /実車で適合を確認済み/)
    assert.doesNotMatch(JSON.stringify(item), /実車適合は未確認|適合・取付条件は確認中|実車確認後/)
  }
  const oxygen = product('f450gs-o2-sensor-guard')
  assert.equal(oxygen.priceLabel, '7,980円')
  assert.match(oxygen.priceNote, /1個/)
  assert.match(oxygen.summary, /22mm.*2個.*15,960円/)
  assert.equal(oxygen.imageKind, 'photo')
  assert.equal(oxygen.photos.length, 7)
  assert.equal(oxygen.photos[0].name, 'f450gs-o2-sensor-guard-installed')
  assert.ok(oxygen.photos.slice(0, 5).every(photo => photo.imageLabel === '実車装着例'))
  assert.ok(oxygen.photos.slice(5).every(photo => photo.imageLabel.startsWith('CAD')))
  for (const photo of oxygen.photos) {
    for (const width of [640, photo.width]) {
      const data = await readFile(new URL(`../public/images/parts/guard-factory/${photo.name}-${width}.webp`, import.meta.url))
      assert.equal(data.toString('ascii', 8, 12), 'WEBP')
    }
  }
})

test('installed F450GS guards show matching photographs, price and purchase link without reservations', async () => {
  for (const [slug, asin, price, count] of [
    ['f450gs-rear-master-cylinder-guard','B0HXXMBLCY',4980,5],
    ['f450gs-brake-hose-guard','B0HXXK2BVF',3980,1],
  ]) {
    const item = product(slug)
    assert.equal(item.development,false)
    assert.equal(item.amazonOffers.length,1)
    assert.equal(item.amazonOffers[0].asin,asin)
    assert.equal(item.priceLabel,item.amazonOffers[0].priceLabel)
    assert.match(productDescription(item,true),/Amazonで販売中/)
    assert.doesNotMatch(productDescription(item,true),/開発中|予定|仮予約|未定/)
    const schema = productSchema(item,'https://dustline.jp' + guardFactoryProductPath(slug),'photo.webp')
    assert.equal(schema.offers[0].price,price)
    assert.equal(schema.offers[0].url,'https://www.amazon.co.jp/dp/'+asin)
    assert.equal(item.photos.filter(p=>p.imageLabel==='実車装着例').length,count)
    for (const p of item.photos.slice(0,count)) {
      for(const w of [640,p.width]) {
        const b=await readFile(new URL('../public/images/parts/guard-factory/'+p.name+'-'+w+'.webp',import.meta.url))
        assert.equal(b.toString('ascii',8,12),'WEBP')
      }
    }
  }
})

test('reader guides are canonical, indexed and reachable without publishing trade prices', async () => {
  const files = await Promise.all(['src/main.jsx','scripts/prerender.mjs','public/route-compat.js','src/lib/english-translation.js','public/sitemap.xml'].map(path=>readFile(new URL('../'+path,import.meta.url),'utf8')))
  for(const path of ['/paint/examples/','/parts/f450gs/','/magazine/print/']) {
    for(const text of files) assert.ok(text.includes(path),path)
  }
  const page = await readFile(new URL('../src/ReaderGuides.jsx',import.meta.url),'utf8')
  assert.match(page,/topic=magazine&service=print/)
  assert.match(page,/店頭価格 1,980円/)
  assert.doesNotMatch(page,/業販価格|掛率|モトラッド静岡/)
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
