import './stockist.css'

const firstOrders = [
  { copies: 5, postage: 'お店のご負担' },
  { copies: 10, postage: 'お店とDUST LINEで折半' },
  { copies: 20, postage: 'DUST LINEが負担' },
]

const benefits = [
  {
    title: 'GUARD FACTORY製品を業販価格で。',
    photo: {
      file: 'parts/guard-factory/f450gs-master-oblique-photo-20261013-1280.webp',
      alt: 'G.Fのロゴを切り抜いたF450GS用リアマスターシリンダーカップガード',
      width: 1280, height: 960,
    },
    text: 'ガードファクトリーの製品を取扱店向けの業販価格で仕入れられます。店頭での販売や、お客様の愛車に合わせたパーツのご提案にご活用ください。',
  },
  {
    title: 'お客様からの塗装依頼にも、業販価格を。',
    photo: {
      file: 'paint-service/paint-finish-caliper-red.webp',
      alt: '塗装事例。光沢のある赤に仕上げたブレーキキャリパー',
      width: 1108, height: 1477,
    },
    text: 'お客様からお預かりしたバイクパーツの塗装を、取扱店向けの業販価格で承ります。パウダーコート、セラコート、ガンコートの3種類に対応します。',
  },
  {
    title: '紙版を探す読者に、お店を知ってもらえる。',
    photo: {
      file: 'magazine/issue-03/stockist-counter-issue-02.jpg',
      alt: '店頭のカウンターにバイク用品のカタログと並ぶDUST LINE第2号',
      width: 1567, height: 1045,
    },
    text: 'DUST LINEの紙版を手に入れるために、実際にお店まで足を運ぶ読者がいます。本を手渡すときに、愛車や次の行き先の話を始められます。',
  },
  {
    title: '旅の記事から、用品や整備の相談へ。',
    text: 'たとえば、荷物を満載したバイクの写真を開いて「この積み方なら、自分のバイクにも合うかな」。実際の旅の様子を見ながら、バッグ選びや出発前の点検について話せます。',
  },
  {
    title: 'お店独自の特典で、再訪のきっかけを。',
    text: '第3号では、お店ごとに読者特典を選べる企画を検討しています。用品の割引や食後のコーヒーなど、再訪のきっかけになる特典を誌面で紹介し、利用件数も振り返れる仕組みです。',
  },
]

const questions = [
  ['製品や塗装の業販価格を知りたいのですが。', '製品は車種とご希望のパーツ名、塗装は部品名とご希望の仕上げをお知らせください。取扱店向けの価格やお取引の条件を個別にご案内します。'],
  ['どんな店舗が対象ですか？', 'バイク販売店、整備工場、用品店のほか、ライダーが集まるカフェや宿泊施設など、紙版を店頭で販売していただけるお店を募集しています。'],
  ['初回の冊数や送料はどう決まりますか？', '初回は5冊・10冊・20冊の買い切りをご提案しています。1店舗につき国内1か所へまとめて発送します。送料は配送先と箱のサイズで変わります。ご注文前に送料を含むお支払い総額と納品時期をご案内します。冊数が未定の場合や追加の仕入れもご相談ください。'],
  ['読者特典を付ける必要はありますか？', '紙版のお取扱いだけでもご相談いただけます。読者特典は任意の企画案です。実施する場合は、内容・期間・利用上限・費用負担を事前に相談します。'],
]

export default function StockistPage({ assetPath, contactUrl, magazinePath }) {
  return (
    <main className="stockist" id="main">
      <section className="st-lead" aria-labelledby="st-title">
        <div className="st-layout st-lead__grid">
          <div className="st-lead__intro">
            <p className="st-kicker">第3号　／　紙版</p>
            <h1 id="st-title"><span>DUST LINE</span>取扱店募集</h1>
            <p className="st-intro">紙の一冊を求めて、ライダーがお店へ。</p>
            <p className="st-copy">第3号の紙版を店頭で販売してくださるお店を募集します。取扱店には、<strong>GUARD FACTORY製品とパーツ塗装の業販価格</strong>もご用意しています。</p>
            <a className="st-link" href={contactUrl}>取扱条件を相談する<span aria-hidden="true">→</span></a>
          </div>
          <figure className="st-books">
            <div>
              <img className="st-book1" src={assetPath('cover-issue-01-r1200gs.webp')} alt="DUST LINE 創刊号の表紙" width="1024" height="1536" />
              <img className="st-book2" src={assetPath('magazine/issue-02/issue-02-cover-960.webp')} alt="第2号の表紙　ユーラシア大陸横断。" width="960" height="1357" fetchPriority="high" />
            </div>
            <figcaption>既刊の表紙　／　創刊号・第2号</figcaption>
          </figure>
        </div>
      </section>

      <section className="st-orders" aria-labelledby="st-orders-title">
        <div className="st-layout">
          <div>
            <h2 id="st-orders-title">紙版の仕入れ</h2>
            <p className="st-prices">店頭価格　1,980円（税込）<br />業販価格　<strong>要問い合わせ</strong></p>
            <p>ご希望の冊数とお届け先を編集部にお知らせください。業販価格と送料を個別にご案内します。</p>
          </div>
          <div>
            <table>
              <caption>初回の仕入れと送料<span>買い切り・国内1か所へ一括発送</span></caption>
              <thead><tr><th scope="col">冊数</th><th scope="col">送料の負担</th></tr></thead>
              <tbody>{firstOrders.map(({ copies, postage }) => (
                <tr key={copies}><th scope="row">{copies}冊</th><td>{postage}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="st-layout st-reasons" aria-labelledby="st-benefits">
        <div className="st-reasons__intro">
          <div>
            <h2 id="st-benefits">お店で扱うメリット</h2>
            <p className="st-copy">DUST LINEは、オフロードバイクで旅する人の体験や、旅を支える道具と整備を紹介する雑誌です。</p>
          </div>
          <a className="st-detail" href={magazinePath}>既刊の内容を見る <span aria-hidden="true">↗</span></a>
        </div>
        <ol>{benefits.map(({ title, text, photo }) => (
          <li key={title} className={photo ? 'st-illustrated' : undefined}>
            {photo && <img src={assetPath(photo.file)} alt={photo.alt} width={photo.width} height={photo.height} loading="lazy" />}
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}</ol>
      </section>

      <section className="st-questions" aria-labelledby="st-faq">
        <div className="st-layout">
          <h2 id="st-faq">お取扱いについて</h2>
          <div>{questions.map(([title, text]) => (
            <details key={title}><summary>{title}</summary><p>{text}</p></details>
          ))}</div>
        </div>
      </section>

      <section className="st-contact" aria-labelledby="st-contact-title">
        <div className="st-layout">
          <div>
            <h2 id="st-contact-title">第3号の取扱いを相談する</h2>
            <p>店舗名・所在地（市区町村まで）・業種・ご希望の冊数をお知らせください。<br />製品の仕入れや塗装の業販についても、一緒にご相談いただけます。<br />お問い合わせの時点で発注は確定しません。</p>
          </div>
          <a className="st-link" href={contactUrl}>編集部に問い合わせる<span aria-hidden="true">→</span></a>
        </div>
      </section>
    </main>
  )
}
