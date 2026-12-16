import { underGuardLaunch } from './djebel-under-guard'
import './djebel-under-guard.css'

function ArticlePhoto({ assetPath, file, alt, caption, portrait = false }) {
  return (
    <figure className={portrait ? 'under-guard-article__portrait' : undefined}>
      <img
        src={assetPath(`djebel-under-guard/${file}.webp`)}
        width={portrait ? 810 : 1080}
        height={portrait ? 1080 : 810}
        alt={alt}
        loading="lazy"
        decoding="async"
      />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

export function UnderGuardTeaser({ assetPath, articlePath }) {
  return (
    <article className="under-guard-teaser">
      <a href={articlePath} className="under-guard-teaser__link">
        <img src={assetPath(underGuardLaunch.photo)} width="1600" height="1200" alt="" loading="lazy" decoding="async" />
        <div className="under-guard-teaser__copy">
          <p className="under-guard-article__brand">GUARD FACTORY</p>
          <h3>ジェベル250用 アンダーガード</h3>
          <p>アルミ6mm。販売予約を受け付けています。</p>
          <span className="under-guard-article__text-link">実走テストと予約案内を見る <span aria-hidden="true">→</span></span>
        </div>
      </a>
    </article>
  )
}

export default function DjebelUnderGuardArticle({ assetPath, contactUrl, productPath, brandPath }) {
  return (
    <main id="main" className="under-guard-article">
      <article>
        <header className="under-guard-article__hero">
          <div className="under-guard-article__hero-inner">
            <div>
              <p className="under-guard-article__brand">GUARD FACTORY</p>
              <h1><span>ジェベル250（SJ45A）用</span><span>アルミ6mmアンダーガード、販売予約開始</span></h1>
              <p className="under-guard-article__lead">クランクケースとドレンボルトを、車体の下から守る。ガードファクトリーが、ジェベル250（SJ45A）用アンダーガードの販売予約を開始します。</p>
              <p className="under-guard-article__price"><strong>{underGuardLaunch.price}</strong>（税込）</p>
              <a className="button under-guard-article__button" href={contactUrl}>予約について問い合わせる</a>
            </div>
            <figure>
              <img
                src={assetPath(underGuardLaunch.photo)}
                width="1600"
                height="1200"
                alt="ジェベル250のエンジン下に半艶黒のアンダーガードを装着した車体側面"
                fetchPriority="high"
              />
              <figcaption>アルミ6mmのアンダーガードを取り付けたジェベル250。</figcaption>
            </figure>
          </div>
        </header>
        <div className="under-guard-article__body">
          <section aria-labelledby="why-guard">
            <h2 id="why-guard">ドレンボルトに残った打痕</h2>
            <p>ガードファクトリーから、ジェベル250用の新しいアンダーガードを発売します。純正品は廃番から数年が経ち、今では貴重な部品です。ガードが付いていない車両も多く、荒れた路面では、石や段差でクランクケースを強打したり、ドレンボルトに打痕が残ったりします。</p>
            <div className="under-guard-article__photos">
              <ArticlePhoto assetPath={assetPath} file="engine-underside" portrait
                alt="フレームの間からクランクケースと車体下部が見えるジェベル250の下面"
                caption="ガードを外した状態。フレームの間にエンジン下部が見える。" />
              <ArticlePhoto assetPath={assetPath} file="drain-bolt"
                alt="ジェベル250のドレンボルト頭部に付いた打痕の拡大"
                caption="ドレンボルト頭部に残る打痕。" />
            </div>
          </section>
          <section aria-labelledby="field-test">
            <h2 id="field-test">実戦で耐久性を確かめてみた</h2>
            <p>板厚6mmのアルミを使い、前側を立ち上げてエンジン下面から前方まで覆う形状にしました。表面は半艶黒のパウダーコートで仕上げています。</p>
            <p>実車での走行テストでは、岩に乗り上げてもガードが衝撃を受け止め、クランクケースやドレンボルトに目立つ損傷は見られませんでした。</p>
            <div className="under-guard-article__photos">
              <ArticlePhoto assetPath={assetPath} file="front"
                alt="前方下から見たアンダーガードの立ち上がりとエンジンを覆う形状"
                caption="前輪側の下から見た装着状態。ガードの前縁が立ち上がっている。" />
              <ArticlePhoto assetPath={assetPath} file="plate"
                alt="車両から外したアンダーガードの表面と擦れ跡"
                caption="激しいオフロード走行後のガード。飛び石が当たっても塗装に目立つ剥がれはなく、大きな石が当たった箇所もえぐれにとどまり、本体に割れは見られなかった。" />
            </div>
          </section>
          <section className="under-guard-article__reservation" aria-labelledby="reservation">
            <h2 id="reservation">販売予約のご案内</h2>
            <dl>
              <div><dt>対象型式</dt><dd>{underGuardLaunch.model}</dd></div>
              <div><dt>材質・板厚</dt><dd>アルミ・6mm</dd></div>
              <div><dt>仕上げ</dt><dd>半艶黒のパウダーコート</dd></div>
              <div><dt>価格</dt><dd>{underGuardLaunch.price}（税込）</dd></div>
            </dl>
            <p>公式サイトのお問い合わせフォームから、車両の型式とご希望の数量をお知らせください。</p>
            <div className="under-guard-article__actions">
              <a className="button under-guard-article__button" href={contactUrl}>予約・適合について問い合わせる</a>
              <a className="under-guard-article__text-link" href={productPath}>製品情報を見る <span aria-hidden="true">→</span></a>
              <a className="under-guard-article__text-link" href={brandPath}>ガードファクトリーとは？ <span aria-hidden="true">→</span></a>
            </div>
          </section>
        </div>
      </article>
    </main>
  )
}
