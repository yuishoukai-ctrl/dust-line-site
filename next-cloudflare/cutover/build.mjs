// Build the Cloudflare site and Worker without deploying or loading .env files.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {build as ui} from 'vite'
import {build as bundle} from 'esbuild'
import react from '@vitejs/plugin-react'
import pdfAssetsPlugin from '../../scripts/pdf-assets-plugin.mjs'
const releaseBuild=process.argv.includes('--release')
const dir=resolve(releaseBuild?'qa/release-13':'qa/cutover-11')
await mkdir(dir,{recursive:true})
const sql=async name=>readFile(new URL(name,import.meta.url),'utf8')
const schema=[await sql('../members/schema.sql'),
 await sql('../commerce/schema.sql'),
 await sql('../migration/schema.sql'),await sql('schema.sql')].join('\n')
await writeFile(dir+'/init.sql',schema)
const siteKey=process.env.VITE_PARTS_RESERVATION_TURNSTILE_SITE_KEY||''
const ga=releaseBuild?process.env.VITE_GA4_MEASUREMENT_ID||'':''
if(releaseBuild&&(!/^0x[\w-]{16,90}$/.test(siteKey)||(ga&&!/^G-[A-Z0-9]{5,20}$/.test(ga))))throw Error('RELEASE_SETTINGS')
const inputs={VITE_DUSTLINE_CUTOVER:'true',VITE_GA4_MEASUREMENT_ID:ga,VITE_R2_ISSUES:'issue-01,issue-02',VITE_ISSUE_PAYMENTS_ENABLED:'true',VITE_GA_MEASUREMENT_ID:'',
 VITE_PARTS_RESERVATIONS_ENABLED:'false',VITE_SUPABASE_URL:'',VITE_SUPABASE_ANON_KEY:'',
 VITE_PARTS_RESERVATION_TURNSTILE_SITE_KEY:siteKey}
const adapters=[{find:'./lib/parts-reservation-config',replacement:resolve('next-cloudflare/transfer/parts-config.js')}]
const entry=resolve('next-cloudflare/cutover/client.jsx')
await ui({envDir:false,configFile:false,plugins:[react(),pdfAssetsPlugin()],
 resolve:{alias:[...adapters,{find:/^\.\/lib\/(supabaseClient|membership)(\.js)?$/,replacement:entry}]},
 define:Object.fromEntries(Object.entries(inputs).map(([k,v])=>['import.meta.env.'+k,JSON.stringify(v)])),
 build:{outDir:dir+'/site',emptyOutDir:releaseBuild},logLevel:'warn'})
await bundle({entryPoints:['next-cloudflare/cutover/worker.mjs'],outfile:dir+'/candidate.mjs',platform:'browser',
  external:['node:*'],format:'esm',bundle:true,conditions:['worker','workerd'],minify:true})
console.log('CANDIDATE_OK','cloudflare-parts')
