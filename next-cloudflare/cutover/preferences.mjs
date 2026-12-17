import { readBody } from '../members/index.mjs'
import {contactSender,contactRecipient} from '../../src/lib/contact.js'
const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}})
const preferences=row=>({notify_new_issues:!!row.notify_new_issues,notify_events:!!row.notify_events})

export async function settings(req,env,user,op){
  if(!user)return reply({},401)
  const body=await readBody(req)
  if(!body||body.id!==user.id)return reply({},409)
  const q=(sql,...values)=>env.DB.prepare(sql).bind(...values)
  const read=()=>q(`SELECT p.notify_new_issues,p.notify_events,w.member_id AS pending,
    COALESCE(n.request_id,h.id) AS request_id, COALESCE(h.status,'requested') AS status
    FROM migration_preferences p LEFT JOIN member_withdrawals w USING(member_id)
    LEFT JOIN withdrawal_notice n USING(member_id) LEFT JOIN migration_withdrawal_history h USING(member_id)
    WHERE p.member_id=?`,user.id)
  let notified=null
  if(op==='preferences'){
    const {notify_new_issues:a,notify_events:b}=body
    if(typeof a!=='boolean'||typeof b!=='boolean')return reply({},400)
    const updated=await q(`UPDATE migration_preferences SET notify_new_issues=?1,notify_events=?2
      WHERE member_id=?3 AND ((?1=0 AND ?2=0) OR NOT EXISTS(
        SELECT 1 FROM member_withdrawals WHERE member_id=?3)) RETURNING *`,Number(a),Number(b),user.id).first()
    return updated?reply(preferences(updated)):reply({error:'WITHDRAWAL_PENDING'},409)
  }
  if(op==='withdraw'){
    const id=crypto.randomUUID()
    const [inserted]=await env.DB.batch([
      q('INSERT INTO member_withdrawals(member_id) VALUES(?) ON CONFLICT DO NOTHING RETURNING member_id',user.id),
      q(`INSERT INTO withdrawal_notice(member_id,request_id)
         SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM migration_withdrawal_history WHERE member_id=?) ON CONFLICT DO NOTHING`,user.id,id,user.id),
      q('UPDATE migration_preferences SET notify_events=0,notify_new_issues=0 WHERE member_id=?',user.id),
    ])
    if(inserted.results.length)try{
      await env.CONTACT_EMAIL.send({from:{email:contactSender,name:'DUST LINE'},to:contactRecipient,
        subject:'DUST LINE 退会申請',text:'退会申請を受け付けました。受付番号 '+id+' をご確認ください。'})
      notified=true
      await q('UPDATE withdrawal_notice SET delivered_at=unixepoch() WHERE request_id=?',id).run()
    }catch{notified=false}
  }
  const r=await read().first()
  if(!r)return reply({},503)
  return reply({preferences:preferences(r),request:r.pending?{id:r.request_id,status:r.status}:null,notified})
}
