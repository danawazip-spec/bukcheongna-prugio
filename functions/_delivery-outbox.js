import {decrypt,ensureOutbox} from './_shared.js';
import {deliverToSheet} from './_sheet-delivery.js';

// The queue holds IDs and delivery status only; customer details remain encrypted in leads.
export async function drainOutbox(env,fetcher=fetch){
 if(env.SHEETS_ENABLED!=='true')return {processed:0,enabled:false};
 await ensureOutbox(env.DB);
 const now=Date.now();
 const {results}=await env.DB.prepare("SELECT o.lead_id FROM delivery_outbox o JOIN leads l ON l.id=o.lead_id WHERE o.state IN ('pending','retry','sending') AND o.next_attempt<=? AND o.attempts<8 AND l.expires_at>? ORDER BY o.next_attempt LIMIT 1").bind(now,now).all();
 let processed=0;
 for(const item of results){
  const lease=await env.DB.prepare("UPDATE delivery_outbox SET state='sending',attempts=attempts+1,next_attempt=?,updated_at=? WHERE lead_id=? AND next_attempt<=? AND state IN ('pending','retry','sending') AND attempts<8 RETURNING attempts").bind(now+120000,now,item.lead_id,now).first();
  if(!lease)continue;
  try{
   const row=await env.DB.prepare('SELECT payload,created_at,expires_at FROM leads WHERE id=? AND expires_at>?').bind(item.lead_id,Date.now()).first();
   if(!row)continue;
   const lead=await decrypt(row.payload,env.DATA_KEY);
   const result=await deliverToSheet(env,{...lead,id:item.lead_id,createdAt:row.created_at,expiresAt:row.expires_at},fetcher);
   const state=result.state==='saved'?'saved':lease.attempts>=8?'failed':'retry';
   await env.DB.prepare('UPDATE delivery_outbox SET state=?,notification=?,next_attempt=?,updated_at=? WHERE lead_id=?').bind(state,result.notification||result.state,Date.now()+Math.min(3600000,60000*2**lease.attempts),Date.now(),item.lead_id).run();
  }catch{
   await env.DB.prepare("UPDATE delivery_outbox SET state=?,notification='unconfirmed',next_attempt=?,updated_at=? WHERE lead_id=?").bind(lease.attempts>=8?'failed':'retry',Date.now()+Math.min(3600000,60000*2**lease.attempts),Date.now(),item.lead_id).run();
  }
  processed++;
 }
 return {processed,enabled:true};
}
