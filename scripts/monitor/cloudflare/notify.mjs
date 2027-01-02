const remindAfter = 6 * 60 * 60 * 1000
const coverage = 'reader-payments-publication-1'
const recipient = 'dustlineadv@gmail.com'
const labels = { ready: '監視開始テスト', alarm: '障害検知', reminder: '障害継続', recovered: '復旧' }

export async function report(storage, mail, result) {
  const last = await storage.get('latest')
  if (last && last.time >= result.time) return 'stale'
  const incident = result.errors.map(e => e.name).sort().join('・')
  let kind
  if (incident) {
    if (incident !== last?.incident) kind = 'alarm'
    else if (result.time - last.sent >= remindAfter) kind = 'reminder'
  } else if (!last) kind = 'ready'
  else if (last.incident) kind = 'recovered'
  else if (last.coverage !== coverage) kind = 'ready'

  if (kind) {
    const time = new Date(result.time + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ')
    const names = incident || last?.incident || '会員ログイン・PDF閲覧・決済・Worker公開設定'
    await mail.send({
      from: { email: 'contact-form@contact-mail.dustline.jp', name: 'DUST LINE サイト監視' },
      to: recipient,
      subject: '【DUST LINE ' + labels[kind] + '】' + names,
      text: [
        'Cloudflare 定期監視　' + time + '（日本時間）',
        kind === 'ready' ? '監視が開始されました。障害は発生していません。' :
          incident ? '30秒後の再確認でも異常を検知しました。' : 'すべての項目が正常に戻りました。',
        ...result.errors.map(e => '・' + e.name + '　' + e.detail),
        '',
        '確認対象　会員ログイン、創刊号・第2号のPDF、閲覧API、購入手続き、Stripe稼働状況、決済反映、購入後の閲覧権限',
        '公開設定　公式サイトと監視Workerの標準URL、バージョン別URL、プレビュー環境、独自ドメイン',
        ...(result.verifiedDay ? ['両号のPDFを全件読み込み、配信元の確定版との一致を確認しました。'] : []),
        'https://dustline.jp/issues/issue-01/',
        'https://dustline.jp/magazine/issue-02/',
        ...(incident ? ['', '実機で状況を確認してください。監視では購入や会員登録を行いません。'] : []),
      ].join('\n'),
    })
  }
  // Only commit after the mail service accepts the message. Retry on the next tick on failure.
  await storage.put('latest', { time: result.time, incident, sent: kind ? result.time : last.sent,
    coverage, verifiedDay: result.verifiedDay ?? last?.verifiedDay ?? null })
  return kind || 'quiet'
}
