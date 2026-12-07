import {conversionEvents,isMilestone} from '../public/conversion-events.js';
import {hmac,authenticated} from './_shared.js';
import {classify,sourceRecord,leadSource,PLATFORMS} from '../public/attribution.js';
export {PLATFORMS,leadSource};
const initialized=new WeakSet();
export const kstDay=ms=>new Date(ms+32400000).toISOString().slice(0,10);
export function bounds(params,now=Date.now()){const today=kstDay(now),startOf=day=>Date.parse(day+'T00:00:00+09:00'),shift=(day,n)=>kstDay(startOf(day)+n*86400000);let start=today,end=today,preset=params.get('period')||'7d';if(preset==='yesterday')start=end=shift(today,-1);else if(preset==='7d')start=shift(today,-6);else if(preset==='30d')start=shift(today,-29);else if(preset==='month')start=today.slice(0,7)+'-01';else if(preset==='last_month'){end=shift(today.slice(0,7)+'-01',-1);start=end.slice(0,7)+'-01'}else if(preset==='all')start='2000-01-01';else if(preset==='custom'){start=params.get('start')||'';end=params.get('end')||''}else if(preset!=='today')throw Error('기간을 확인해 주세요.');if(![start,end].every(x=>/^20\d\d-\d\d-\d\d$/.test(x)&&Number.isFinite(startOf(x))&&kstDay(startOf(x))===x)||start>end)throw Error('시작일과 종료일을 확인해 주세요.');return {start,end,from:startOf(start),to:startOf(shift(end,1)),preset}}
export async function ensureAnalytics(db){if(initialized.has(db))return;for(const sql of [
 'CREATE TABLE IF NOT EXISTS analytics_meta(id TEXT PRIMARY KEY,value TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS analytics_visitors(id TEXT PRIMARY KEY,first_session TEXT NOT NULL,first_at INTEGER NOT NULL,last_at INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS analytics_sessions(id TEXT PRIMARY KEY,visitor_id TEXT NOT NULL,platform TEXT NOT NULL,device TEXT NOT NULL,created_at INTEGER NOT NULL,last_at INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS analytics_presence(day TEXT NOT NULL,visitor_id TEXT NOT NULL,first_at INTEGER NOT NULL,last_at INTEGER NOT NULL,PRIMARY KEY(day,visitor_id))',
 'CREATE INDEX IF NOT EXISTS analytics_sessions_time ON analytics_sessions(created_at)',
 'CREATE TABLE IF NOT EXISTS analytics_facts(id TEXT PRIMARY KEY,event TEXT NOT NULL,day TEXT NOT NULL,hour INTEGER NOT NULL,platform TEXT NOT NULL,device TEXT NOT NULL,is_new INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS analytics_facts_day ON analytics_facts(day,event)',
 'CREATE TABLE IF NOT EXISTS analytics_totals(day TEXT NOT NULL,hour INTEGER NOT NULL,platform TEXT NOT NULL,device TEXT NOT NULL,event TEXT NOT NULL,is_new INTEGER NOT NULL,n INTEGER NOT NULL,PRIMARY KEY(day,hour,platform,device,event,is_new))'
])await db.prepare(sql).run();await db.prepare("INSERT OR IGNORE INTO analytics_meta(id,value) VALUES('started_at',?)").bind(String(Date.now())).run();initialized.add(db)}
export async function excluded(request,env,explicit=false){if(explicit||/bot|spider|crawler|headless|lighthouse|pagespeed|preview|slurp|curl|wget|python|facebookexternalhit|whatsapp/i.test(request.headers.get('User-Agent')||'')||request.cf?.botManagement?.verifiedBot)return true;if(await authenticated(request,env))return true;const cookie=request.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith('cm_stats_exclude='))?.slice(17);if(cookie){const [expiry,sig]=cookie.split('.');if(Number(expiry)>Date.now()&&sig===await hmac('exclude.'+expiry,env.SESSION_KEY))return true}return false}
export function fact(db,id,event,now,platform='unknown',device='unknown',isNew=0){return db.prepare('INSERT OR IGNORE INTO analytics_facts(id,event,day,hour,platform,device,is_new,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,event,kstDay(now),new Date(now+32400000).getUTCHours(),PLATFORMS[platform]?platform:'unknown',device,isNew?1:0,now)}
const validId=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/i.test(s);
export async function trackPage(request,env,data){await ensureAnalytics(env.DB);if(!validId(data.visitorId)||!validId(data.sessionId)||!validId(data.eventId))return {invalid:true};const now=Date.now(),vid=await hmac('visitor.'+data.visitorId,env.HMAC_KEY);let sessionId=data.sessionId,sid=await hmac('session.'+sessionId,env.HMAC_KEY);let existing=await env.DB.prepare('SELECT * FROM analytics_sessions WHERE id=?').bind(sid).first();if(existing&&existing.last_at<now-1800000){sessionId=crypto.randomUUID();sid=await hmac('session.'+sessionId,env.HMAC_KEY);existing=null}if(existing&&existing.visitor_id!==vid)return {invalid:true};const platform=existing?.platform||classify(data.source||{}),device=existing?.device||(/mobile|android|iphone|ipad|tablet/i.test(request.headers.get('User-Agent')||'')?'mobile':'pc');await env.DB.prepare('INSERT INTO analytics_visitors(id,first_session,first_at,last_at) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_at=excluded.last_at').bind(vid,sid,now,now).run();const visitor=await env.DB.prepare('SELECT first_session FROM analytics_visitors WHERE id=?').bind(vid).first();const isNew=visitor.first_session===sid;const pageId=await hmac('page.'+data.eventId,env.HMAC_KEY);await env.DB.batch([
 env.DB.prepare('INSERT INTO analytics_sessions(id,visitor_id,platform,device,created_at,last_at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_at=excluded.last_at').bind(sid,vid,platform,device,now,now),
 env.DB.prepare('INSERT INTO analytics_presence(day,visitor_id,first_at,last_at) VALUES(?,?,?,?) ON CONFLICT(day,visitor_id) DO UPDATE SET last_at=excluded.last_at').bind(kstDay(now),vid,now,now),
 fact(env.DB,'visit.'+sid,'visit',existing?.created_at||now,platform,device,isNew),fact(env.DB,'unique.'+await hmac(kstDay(now)+'.'+vid,env.HMAC_KEY),'unique',now,platform,device),...(data.event==='pageview'?[fact(env.DB,pageId,'pageview',now,platform,device)]:[])
]);const expiry=now+1800000,token=sid+'.'+expiry+'.'+await hmac(sid+'.'+expiry,env.SESSION_KEY);return {recorded:true,sessionId,token,expiresAt:expiry}}
export async function sessionFromToken(env,token){if(typeof token!=='string'||token.length>200)return null;const [sid,expiry,sig]=token.split('.');if(!sid||Number(expiry)<Date.now()||sig!==await hmac(sid+'.'+expiry,env.SESSION_KEY))return null;return env.DB.prepare('SELECT * FROM analytics_sessions WHERE id=?').bind(sid).first()}
export async function trackClick(env,data){
  const {event,eventId}=data;
  if(!(['phone_click','reserve_click'].includes(event)||Object.hasOwn(conversionEvents,event))||!validId(eventId))return {invalid:true};
  await ensureAnalytics(env.DB);
  const session=await sessionFromToken(env,data.token);
  if(!session)return {invalid:true};
  const now=Date.now();
  // Use one fact per session and milestone per Korean calendar day.
  const key=isMilestone(event)?[session.id,kstDay(now),event].join('.'):'click.'+eventId;
  const id=await hmac(key,env.HMAC_KEY);
  await env.DB.batch([
    fact(env.DB,id,event,now,session.platform,session.device),
    env.DB.prepare('UPDATE analytics_sessions SET last_at=? WHERE id=?').bind(now,session.id),
  ]);
  return {recorded:true};
}
export async function conversion(env,eventId,lead,now){await ensureAnalytics(env.DB);const platform=leadSource(lead.attribution),device=lead.analyticsDevice||'unknown';if(lead.analyticsExcluded){await fact(env.DB,eventId,'excluded',now,platform,device).run();return}await env.DB.batch([fact(env.DB,eventId,lead.requestKind==='visit'?'visit_saved':'interest_saved',now,platform,device),fact(env.DB,eventId+'.inquiry',lead.inquiry==='sale'?'inquiry_sale':'inquiry_lease',now,platform,device)])}
export async function archiveAnalytics(db){await ensureAnalytics(db);const cutoff=Date.now()-90*86400000;await db.batch([db.prepare('INSERT INTO analytics_totals(day,hour,platform,device,event,is_new,n) SELECT day,hour,platform,device,event,is_new,count(*) FROM analytics_facts WHERE created_at<? GROUP BY day,hour,platform,device,event,is_new ON CONFLICT(day,hour,platform,device,event,is_new) DO UPDATE SET n=n+excluded.n').bind(cutoff),db.prepare('DELETE FROM analytics_facts WHERE created_at<?').bind(cutoff),db.prepare('DELETE FROM analytics_sessions WHERE last_at<?').bind(cutoff),db.prepare('DELETE FROM analytics_presence WHERE last_at<?').bind(cutoff),db.prepare('DELETE FROM analytics_visitors WHERE last_at<?').bind(cutoff)])}
export async function reconcileConversions(env,decrypt){await ensureAnalytics(env.DB);const started=Number((await env.DB.prepare("SELECT value FROM analytics_meta WHERE id='started_at'").first()).value);const {results}=await env.DB.prepare("SELECT e.id,e.created_at,l.payload FROM events e JOIN leads l ON l.id=e.lead_id WHERE e.event IN ('interest_saved','visit_saved') AND e.created_at>=? AND NOT EXISTS(SELECT 1 FROM analytics_facts f WHERE f.id=e.id) ORDER BY e.created_at LIMIT 100").bind(Math.max(started,Date.now()-90*86400000)).all();for(const r of results)await conversion(env,r.id,await decrypt(r.payload,env.DATA_KEY),r.created_at)}
export {sourceRecord};
