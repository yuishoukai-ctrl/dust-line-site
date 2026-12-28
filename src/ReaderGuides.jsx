import { guardFactoryProducts, guardFactoryPhotoPath, guardFactoryProductPath, productStatus } from './guard-factory-products'
import { canReservePart } from './PartsReservationForm'
import { RECENT_FINISHES } from './PaintPricePage'
import './reader-guides.css'

function Intro({ label, title, text, image, alt, width, height, children }) {
  return <header className="reader-intro">
    <div>
      <p className="reader-kicker">{label}</p>
      <h1>{title}</h1>
      <p>{text}</p>
      {children}
    </div>
    <img src={image} width={width} height={height} alt={alt} fetchPriority="high" />
  </header>
}

const positions = [
  ['brake-hose-guard', 'フロントフォーク', 'フォークの脇でブレーキホースが分かれる位置に装着。金色のフォークと並ぶ黒いプレートが分岐ガードです。'],
  ['rear-master-cylinder-guard', 'リアサスペンション', '白いスプリングの手前、フレーム内のリザーバータンクを側面から覆います。キャップ周辺は商品ページの上からの写真で確認できます。'],
  ['o2-sensor-guard', 'エキゾーストパイプ', '対辺22mmのO2センサー単体に装着し、枝や飛び石から守ります。F450GSでは2本のパイプに各1個、計2個が必要です。'],
  ['radiator-guard', 'ラジエーター前面', '前輪の後ろにあるラジエーターの前面を覆うタイプ。ハニカム形状の開口と四隅の取付部を単体写真で紹介しています。'],
  ['indicator-guard', 'ウインカー', 'ウインカーに合わせた左右セット。開口部と固定穴の位置を、実物写真と開発イメージで見比べられます。'],
]

export function F450Guide({ assetPath, basePath }) {
  const items = positions.map(([slug, position, detail]) => ({
    product: guardFactoryProducts.find(p => p.slug === 'f450gs-' + slug), position, detail,
  }))
  const hero = items[1].product.photos[0]
  return <main id="main" className="reader-guide">
    <Intro label="GUARD FACTORY　/　BMW F 450 GS" title="F450GS用ガード5種"
      text="フロントのホース分岐部からリアのリザーバータンクまで。実車で適合を確認した5つのガードを、取り付ける場所から選べます。"
      image={assetPath(guardFactoryPhotoPath(hero.name, hero.width))} width={hero.width} height={hero.height} alt={hero.alt}>
      <a className="reader-action" href="#positions">装着位置と価格を見る ↓</a>
    </Intro>
    <div className="reader-sheet" id="positions">
      {items.map(({ product, position, detail }, i) => {
        const photo = product.photos[0]
        const path = guardFactoryProductPath(product.slug, basePath)
        return <section className="reader-row" key={product.slug}>
          <img src={assetPath(guardFactoryPhotoPath(photo.name, photo.width))}
            srcSet={assetPath(guardFactoryPhotoPath(photo.name, 640)) + ' 640w, ' + assetPath(guardFactoryPhotoPath(photo.name, photo.width)) + ' ' + photo.width + 'w'}
            sizes="(max-width: 740px) 90vw, 500px" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" />
          <div>
            <p className="reader-kicker">0{i + 1}　/　{position}</p>
            <h2>{product.shortName}</h2>
            <p>{detail}</p>
            <p className="reader-cost">{product.priceLabel} <small>{product.priceNote}</small></p>
            {product.slug === 'f450gs-o2-sensor-guard' && <p>1台分の販売予定価格　15,960円</p>}
            <p>{productStatus(product, canReservePart(product))}</p>
            <a href={path}>{product.shortName}の詳細へ →</a>
          </div>
        </section>
      })}
      <aside className="reader-foot"><p>ブレーキホース分岐ガードとリアマスターシリンダーカップガードは、日本製のステンレス製品です。板厚は2mm、仕上げは半艶黒の粉体塗装で、それぞれ本体1点での販売です。最新の価格・在庫は各商品のAmazonリンクからご確認ください。</p><a href={basePath + 'parts/'}>パーツ一覧へ →</a></aside>
    </div>
  </main>
}

export function PrintGuide({ assetPath, basePath }) {
  const contact = basePath + 'contact/?topic=magazine&service=print'
  return <main id="main" className="reader-guide">
    <Intro label="DUST LINE　/　PRINT EDITION" title="紙版の入手方法"
      text="店頭に置いている冊数が限られています。紙のDUST LINEをお探しの方は、まず編集部へお問い合わせください。"
      image={assetPath('magazine/issue-03/stockist-counter-issue-02.jpg')} alt="店頭に置かれたDUST LINE第2号の紙版" width="1567" height="1045">
      <p className="reader-cost">店頭価格 1,980円 <small>税込・1冊</small></p>
      <a className="reader-action" href={contact}>紙版について編集部に問い合わせる →</a>
    </Intro>
    <div className="reader-sheet">
      <section className="reader-row reader-book">
        <img src={assetPath('magazine/issue-02/issue-02-cover-480.webp')} alt="DUST LINE 第2号 ユーラシア大陸横断。の表紙" width="480" height="679" loading="lazy" />
        <div><p className="reader-kicker">DUST LINE　/　ISSUE 02</p><h2>第2号「ユーラシア大陸横断。」</h2>
          <p>DUCATI DesertXで日本から韓国、ロシア、モンゴルへ。旅の記録に加えて、みちのくアドベンチャーラリーや、ツーリングの宿選びに役立つHOTEL AZも紹介しています。</p>
          <h3>紙版をご希望の方へ</h3>
          <p>ご希望の号と冊数をフォームにご記入ください。編集部から在庫と入手方法をご案内します。お問い合わせだけで注文やお支払いは発生しません。</p>
          <a href={contact}>紙版の在庫と入手方法を聞く →</a>
          <h3>電子版を読みたい方へ</h3>
          <p>第2号の電子版は税込1,480円。公式サイトでの購入後はブラウザで読めるほか、PDFを保存できます。</p>
          <a href={basePath + 'magazine/issue-02/'}>第2号の目次と電子版の購入案内 →</a>
        </div>
      </section>
      <aside className="reader-foot"><p>お店で紙版を販売したい事業者様へ</p><a href={basePath + 'stockists/'}>第3号の取扱店募集について →</a></aside>
    </div>
  </main>
}

const finishNotes = {
  wheels: ['ホイールの艶あり黒', 'リムに光が走る艶ありの黒。前後のホイールを並べて、スポークの奥まで光の当たり方を見比べてください。', 'powder-coating'],
  parts: ['ステップとブラケットの黒', '面の広いキャリア部品から小さなブラケットまで、黒に揃えた例です。複数点のご相談では、全体とそれぞれの形状が分かる写真が役立ちます。', 'powder-coating'],
  silver: ['シルバーのキャリパー', '明るいシルバーは、取り付け部や鋳物の曲面がよく分かります。見積もりの際は、分解状態と個数もお知らせください。', 'cerakote'],
  red: ['赤のキャリパー', 'ホイールの内側に色を添える赤。希望色に近い写真がある場合は、見積もりの際に参考としてお送りください。', 'cerakote'],
}

export function FinishGallery({ basePath, assetPath, paintFormUrl }) {
  return <main id="main" className="reader-guide">
    <Intro label="DUST LINE GARAGE　/　FINISH GALLERY" title="バイク部品の塗装施工例"
      text="艶のある黒で揃えた足まわりと、色で表情が変わるキャリパー。実際に塗装した部品を、仕上がりの参考にご覧ください。"
      image={assetPath('paint-service/paint-finish-960.webp')} width="960" height="563" alt="DUST LINE GARAGEで塗装したバイク部品">
      <a className="reader-action" href={paintFormUrl}>塗装の見積もりを相談する →</a>
    </Intro>
    <div className="reader-sheet">
      {RECENT_FINISHES.map((item, i) => {
        const [title, text, category] = finishNotes[item.key]
        return <section className="reader-row" key={item.image}>
          <img src={item.image} width={item.width} height={item.height} loading="lazy" alt={item.alt} />
          <div><p className="reader-kicker">0{i + 1}　/　{item.label}</p><h2>{title}</h2><p>{text}</p>
            <a href={basePath + 'paint/#paint-' + category}>{category === 'cerakote' ? 'キャリパーの参考料金（セラコート）' : 'パウダーコートの料金を見る'} →</a>
          </div>
        </section>
      })}
      <aside className="reader-foot"><h2>仕上げを決める前に。</h2>
        <p>写真の色は、光の当たり方や画面によっても変わります。車種・部品名・希望の色と艶をお知らせください。部品の写真は、編集部からの返信メールに添付してお送りください。</p>
        <a href={basePath + 'articles/powder-coat-pannier-stay/'}>パニアステーのパウダーコート施工記事を読む →</a>
        <a href={paintFormUrl}>部品の塗装を相談する →</a>
      </aside>
    </div>
  </main>
}
