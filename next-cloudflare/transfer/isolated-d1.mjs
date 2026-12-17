import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {readFile} from 'node:fs/promises'
export async function isolated(r,fn){
  const mf=new Miniflare(convertV4MiniflareOptions({modules:true,
    script:'export default {fetch(){return new Response(null,{status:404})}}',
    host:'127.0.0.1',port:0,d1Databases:['DB'],d1Persist:false,compatibilityDate:'2026-10-07',
    outboundService:()=>new Response(null,{status:503}),verbose:false}))
  try{
    const db=await mf.getD1Database('DB')
    const ddl=(await readFile('qa/release-13/init.sql','utf8')).replace(/--.*/g,'')
    const [tables,...triggers]=ddl.split('CREATE TRIGGER ')
    for(const sql of tables.split(';').map(s=>s.trim()).filter(Boolean))await db.prepare(sql).run()
    for(const t of triggers)await db.prepare('CREATE TRIGGER '+t.trim()).run()
    const binding='local-'+crypto.randomUUID()
    await db.prepare("INSERT INTO cutover_state VALUES(1,?,?,'frozen',?,0)").bind(binding,r.mode,r.catalog.price).run()
    return await fn(db,binding)
  }finally{await mf.dispose()}
}
