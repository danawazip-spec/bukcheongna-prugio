import {archiveAnalytics} from '../_analytics.js';
import {json,cleanup} from '../_shared.js';
// Public trigger can only remove records whose approved retention period has expired.
// The daily workflow and any manual trigger share a one-run-per-UTC-day marker.
export async function onRequestPost({request,env}){if(!env.DB)return json({message:'Not configured'},503);const origin=request.headers.get('Origin');if(origin&&origin!==new URL(request.url).origin)return json({},403);try{const key='purge:'+new Date().toISOString().slice(0,10);const existing=await env.DB.prepare('SELECT id FROM rate_limits WHERE id=?').bind(key).first();if(existing)return json({completed:true});await cleanup(env.DB);await archiveAnalytics(env.DB);await env.DB.prepare('INSERT OR IGNORE INTO rate_limits(id,count,expires_at) VALUES(?,1,?)').bind(key,Date.now()+172800000).run();return json({completed:true})}catch{return json({message:'Cleanup failed'},500)}}
