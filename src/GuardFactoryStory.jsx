import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { GuardFactoryLogo } from './GuardFactoryProducts'
import './guard-factory-story.css'

const models = [
  { id: 'guard-factory', name: 'ジェベル250', image: 'djebel250-frame-installed', alt: 'フレームガードとリアマスターシリンダーガードの装着例' },
  { id: 'lineup', name: 'BMW F 450 GS', image: 'f450gs-radiator-oblique-photo-20261013', alt: 'ハニカム状の開口部を設けたラジエーターガード' },
]

function Arrow() {
  return <span className="gfs-arrow" aria-hidden="true">→</span>
}

const armorPhotos = [
  { angle: 'left', focus: [0.54, 0.43], caption: '左側のエンジンガードに重ねた銀色のプレート。' },
  { angle: 'bike', focus: [0.40, 0.70], caption: '右側から見た車体とプレートの装着位置。' },
  { angle: 'right', focus: [0.72, 0.78], caption: '右のシリンダーヘッドを覆うプレート。' },
  { angle: 'front', focus: [0.30, 0.59], caption: '右前方から見たガードとプレートの重なり。' },
]

function ArmorPlate({ assetPath }) {
  const [index, setIndex] = useState(0)
  const [view, setView] = useState(null)
  const dialog = useRef(null)
  const viewport = useRef(null)
  const active = armorPhotos[index]
  const image = (angle, width) => assetPath(`parts/guard-factory/r1300gs-armor-${angle}-${width}.webp`)
  const move = step => setIndex(i => (i + step + armorPhotos.length) % armorPhotos.length)

  useLayoutEffect(() => {
    if (!view) return
    if (!dialog.current.open) dialog.current.showModal()
    if (view === 'fit') return
    const frame = viewport.current
    const center = () => {
      const [x, y] = active.focus
      frame.scrollLeft = frame.scrollWidth * x - frame.clientWidth / 2
      frame.scrollTop = frame.scrollHeight * y - frame.clientHeight / 2
    }
    center()
    const observer = new ResizeObserver(center)
    observer.observe(frame)
    observer.observe(frame.querySelector('img'))
    return () => observer.disconnect()
  }, [view, active])

  return (
    <section id="r1300gs" className="gfs-inner gfs-armor" aria-labelledby="gfs-armor">
      <div className="gfs-armor__copy">
        <p className="gfs-index">04　過去の製品</p>
        <h2 id="gfs-armor">BMW R 1300 GS用<br />アーマープレート</h2>
        <p className="gfs-prose">左右に大きく張り出した、水平対向エンジンのシリンダーヘッド。その両脇に見える銀色の板が、かつてガードファクトリーで販売していたアーマープレートです。</p>
      </div>
      <figure aria-live="polite">
        <button className="gfs-armor__stage" type="button" aria-haspopup="dialog"
          aria-label={`装着写真を拡大　${active.caption}`} onClick={() => setView('detail')}>
          <img src={image(active.angle, 1600)} data-angle={active.angle} width="1600" height="900"
            loading="lazy" alt="BMW R 1300 GS用アーマープレートの装着例" />
          <span aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6M6 10h8M10 6v8" />
            </svg>拡大
          </span>
        </button>
        <figcaption>{active.caption}</figcaption>
      </figure>
      <div className="gfs-armor__thumbs" role="group" aria-label="装着写真を選ぶ">
        {armorPhotos.map((photo, i) => (
          <button type="button" key={photo.angle} aria-pressed={photo === active}
            aria-label={photo.caption} onClick={() => setIndex(i)}>
            <img src={image(photo.angle, 400)} width="400" height="225" alt="" loading="lazy" />
          </button>
        ))}
      </div>
      <dialog className="gfs-viewer" ref={dialog} aria-label="BMW R 1300 GS用アーマープレートの装着写真"
        onClose={() => setView(null)}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault()
            move(event.key === 'ArrowLeft' ? -1 : 1)
          }
        }}>
        {view && <>
          <div className="gfs-viewer__bar">
            <span>{index + 1} / {armorPhotos.length}</span>
            <button type="button" onClick={() => setView(view === 'detail' ? 'fit' : 'detail')}>
              {view === 'detail' ? '全体表示' : '拡大'}
            </button>
            <button type="button" aria-label="閉じる" onClick={() => dialog.current.close()}>×</button>
          </div>
          <div ref={viewport} className="gfs-viewer__image" data-view={view} tabIndex="0">
            <img key={active.angle} src={image(active.angle, 2560)} width="2560" height="1440" alt={active.caption} />
          </div>
          <div className="gfs-viewer__nav">
            <button type="button" aria-label="前の写真" onClick={() => move(-1)}>←</button>
            <p aria-live="polite">{active.caption}</p>
            <button type="button" aria-label="次の写真" onClick={() => move(1)}>→</button>
          </div>
        </>}
      </dialog>
    </section>
  )
}

export default function GuardFactoryStory({ assetPath, partsPath, articlePath, worldTripPath, requestUrl }) {
  useEffect(() => {
    document.title = 'ガードファクトリーとは？｜オフロードパーツ専門ブランド｜DUST LINE'
  }, [])

  return (
    <main id="main" className="gfs">
      <header className="gfs-cover">
        <img className="gfs-cover__ride" src={assetPath('hero-rider.jpg')} width="1800" height="1200"
          alt="砂煙を上げてダートを走るライダー" fetchPriority="high" />
        <div className="gfs-inner gfs-cover__inner">
          <div className="gfs-cover__copy">
            <GuardFactoryLogo assetPath={assetPath} />
            <h1>欲しいパーツがない。<br />だから、自分たちで作る。</h1>
            <p>ガードファクトリーは、オフロードバイク専門誌『DUST LINE』の編集長と副編集長が送り出す、オフロードパーツ専門ブランドです。</p>
            <a className="gfs-button" href="#models">車種別に製品を見る <Arrow /></a>
          </div>
        </div>
      </header>

      <section id="origin" className="gfs-inner gfs-origin" aria-labelledby="gfs-origin">
        <div>
          <p className="gfs-index">01　KLR650</p>
          <h2 id="gfs-origin">始まりは、<br />世界一周の準備。</h2>
          <p className="gfs-prose">編集長の小長谷が、バイクで世界一周に出ようと準備していた頃のことです。旅の相棒に選んだKLR650に37Lのタンクを載せると、エンジンガードがそのままでは付きませんでした。</p>
          <p className="gfs-prose">そこで、旅に必要なガード類を自分で作ることに。これがガードファクトリーの始まりです。</p>
          <a className="gfs-link" href={worldTripPath}>KLR650の製作記を読む <Arrow /></a>
        </div>
        <figure>
          <img src={assetPath('world-trip/engine-guard.jpg')} width="1297" height="731" loading="lazy"
            alt="KLR650の37Lタンクに沿ってエンジンの下まで延びるパイプガード" />
          <figcaption>世界一周に向けて製作中のKLR650。37Lタンクとエンジンガードを合わせたところ。</figcaption>
        </figure>
      </section>

      <section className="gfs-inner gfs-makers" aria-labelledby="gfs-makers">
        <div className="gfs-makers__text">
          <p className="gfs-index">02　THE RIDERS</p>
          <h2 id="gfs-makers">作り手も、ライダーです。</h2>
          <p className="gfs-prose">雑誌を作る私たちにとって、走った先で見つけるのは、記事のネタと、次に作りたいパーツです。</p>
          <dl>
            <div>
              <dt><small>編集長</small>小長谷 一行<span>ぽんさん</span></dt>
              <dd>愛車はBMW F 450 GS。記事の執筆から車両の整備、溶接、塗装、研磨まで手がけます。</dd>
            </div>
            <div>
              <dt><small>副編集長</small>小池 将史<span>ジュニア</span></dt>
              <dd>ツーリングや車両の記事を担当し、部品も製作。愛車はジェベル250XCとR1300GSです。</dd>
            </div>
          </dl>
        </div>
        <div className="gfs-makers__photos">
          <figure>
            <img src={assetPath('editorial-koike-junior.jpg')} width="339" height="714" loading="lazy" alt="林道を走る副編集長の小池将史" />
            <figcaption>林道を走る副編集長、小池。</figcaption>
          </figure>
          <figure>
            <img src={assetPath('parts/side-stand-extension-welding.jpeg')} width="1108" height="1477" loading="lazy" alt="作業台の上のサイドスタンドと溶接したプレート" />
            <figcaption>接地面を広げたサイドスタンド。溶接後の作業台で。</figcaption>
          </figure>
        </div>
      </section>

      <section className="gfs-case" aria-labelledby="gfs-case">
        <div className="gfs-inner">
          <div className="gfs-case__lead">
            <div>
              <p className="gfs-index">03　DJEBEL 250 / SJ45A</p>
              <h2 id="gfs-case">ドレンボルトに残った<br />ひとつの打痕。</h2>
            </div>
            <p className="gfs-prose">ジェベル250のエンジンを下からのぞくと、オイルを抜くためのボルトに、石が当たった跡がありました。純正アンダーガードはすでに廃番。手に入りにくいなら、自分たちで作ろう。そこで選んだのが、厚さ6mmのアルミ板です。</p>
          </div>
          <div className="gfs-case__images">
            <figure className="gfs-mounted">
              <img src={assetPath('djebel-under-guard/front.webp')} alt="エンジンの下を覆い前側が立ち上がった黒いアンダーガード" loading="lazy" />
              <figcaption>前側を立ち上げて、エンジンの下から前方までを覆う形に。仕上げは半艶黒のパウダーコート。</figcaption>
            </figure>
            <figure>
              <img src={assetPath('djebel-under-guard/drain-bolt.webp')} alt="ドレンボルトの頭に付いた打痕" loading="lazy" />
              <figcaption>ガードを付けていなかったときの打痕。</figcaption>
            </figure>
            <figure>
              <img src={assetPath('djebel-under-guard/plate.webp')} alt="走行テスト後に外したガードに残る飛び石の跡" loading="lazy" />
              <figcaption>走行テスト後、今度はガードに傷が残った。</figcaption>
            </figure>
          </div>
          <div className="gfs-case__result">
            <p className="gfs-prose">岩に乗り上げた後、ガードを外して確認しました。アルミには傷が残りましたが、クランクケースとドレンボルトに目立つ損傷はありませんでした。</p>
            <a className="gfs-link" href={articlePath}>実走テストの記事を読む <Arrow /></a>
          </div>
        </div>
      </section>

      <ArmorPlate assetPath={assetPath} />

      <section id="rod-stand" className="gfs-fishing" aria-labelledby="gfs-fishing">
        <div className="gfs-inner">
          <div>
            <p className="gfs-index">05　製品開発中</p>
            <h2 id="gfs-fishing">6本用ロッドスタンド</h2>
            <p className="gfs-prose">知人と一緒に、釣り竿を6本立てられるロッドスタンドを試作しました。六角形のアルミボディを、固定式の3本脚で支える構造です。</p>
            <figure className="gfs-fishing__detail">
              <img src={assetPath('parts/guard-factory/rod-stand-holders.jpg')} width="1477" height="1108" alt="組み立て中のロッドスタンドを上から見たところ" loading="lazy" />
              <figcaption>中央の持ち手を囲むように、6つのホルダーを配置しました。</figcaption>
            </figure>
          </div>
          <figure className="gfs-fishing__stand">
            <img src={assetPath('parts/guard-factory/rod-stand-prototype.webp')} width="1840" height="1376" alt="中央に持ち手がある6本用ロッドスタンドの全体イメージ" loading="lazy" />
            <figcaption>試作品の全体イメージ</figcaption>
          </figure>
        </div>
      </section>

      <section id="models" className="gfs-inner gfs-products" aria-labelledby="gfs-products">
        <p className="gfs-index">06　PRODUCTS</p>
        <div className="gfs-products__head">
          <h2 id="gfs-products">愛車のパーツを探す。</h2>
          <a className="gfs-link" href={partsPath}>全製品を見る <Arrow /></a>
        </div>
        <div className="gfs-products__grid">
          {models.map(model => (
            <a key={model.id} href={`${partsPath}#${model.id}`}>
              <img src={assetPath(`parts/guard-factory/${model.image}-1280.webp`)} alt={model.alt} loading="lazy" />
              <span>{model.name}<Arrow /></span>
            </a>
          ))}
        </div>
      </section>

      <section className="gfs-request" aria-labelledby="gfs-request">
        <div className="gfs-inner">
          <div>
            <h2 id="gfs-request">あなたの「欲しい」を<br />教えてください。</h2>
            <p className="gfs-prose">愛車の車種や年式と、走っていて困った場面を、私たちに聞かせてください。次のパーツを考えるヒントにします。</p>
          </div>
          <a className="gfs-button" href={requestUrl}>開発リクエストを送る <Arrow /></a>
        </div>
      </section>
    </main>
  )
}
