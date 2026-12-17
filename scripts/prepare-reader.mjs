import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { isPublicKey } from '../worker/reader.mjs'

const keys = new Map([
  ['issue-01', ['R2_ISSUE_01_KEY', 'issue-01/v23.pdf']],
  ['issue-02', ['R2_ISSUE_02_KEY', 'issue-02/v49.pdf']],
])

export function readerConfig(base, env) {
  const list = env.VITE_R2_ISSUES
  if (!list) return base
  const issues = list.split(',')
  if (new Set(issues).size !== issues.length || issues.some(id => !keys.has(id))) {
    throw new Error('Invalid VITE_R2_ISSUES')
  }
  const url = env.VITE_SUPABASE_URL?.replace(/\/$/, '')
  if (url !== 'https://vndhldmmhvmpqvaizqci.supabase.co' || !isPublicKey(env.VITE_SUPABASE_ANON_KEY)) {
    throw new Error('Expected DUSTLINE Supabase URL and a public key')
  }
  return {
    ...base,
    assets: { ...base.assets, run_worker_first: [...base.assets.run_worker_first, '/api/reader/*'] },
    r2_buckets: [{ binding: 'MAGAZINES', bucket_name: 'dustline-magazines' }],
    vars: {
      ...base.vars,
      SUPABASE_URL: url,
      SUPABASE_PUBLISHABLE_KEY: env.VITE_SUPABASE_ANON_KEY,
      ...Object.fromEntries(issues.map(id => keys.get(id))),
    },
  }
}

// Always generate a fresh configuration in the repository root, outside dist.
// A stale file must never be reused, even on a rollback to Supabase.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const base = JSON.parse(await readFile(new URL('../wrangler.json', import.meta.url), 'utf8'))
  const config = readerConfig(base, process.env)
  await writeFile(new URL('../wrangler.reader.generated.json', import.meta.url),
    JSON.stringify(config, null, 2) + '\n', { mode: 0o600 })
}
