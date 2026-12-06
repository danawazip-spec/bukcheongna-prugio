import {cleanParams,sourceRecord} from '../public/attribution.js';
export const CONSENT_VERSION='2026-12-06-v4';
export function json(data,status=200,extra={}){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}})}
export function ready(env){return Boolean(env.DB&&env.DATA_KEY&&env.HMAC_KEY&&env.ADMIN_PASSWORD_HASH&&env.SESSION_KEY&&env.COLLECTION_ENABLED==='true'&&['30','90'].includes(env.RETENTION_DAYS)&&env.PRIVACY_NOTICE&&env.CONSULTATION_CONTROLLER_CONFIRMED==='true')}
export function sameOrigin(request){return request.headers.get('Origin')===new URL(request.url).origin}
export async function body(request){if(Number(request.headers.get('Content-Length')||0)>16000)throw Error('TOO_LARGE');const raw=await request.text();if(raw.length>16000)throw Error('TOO_LARGE');return JSON.parse(raw)}
export function validateLead(data){if(!data||typeof data!=='object')return null;const name=String(data.name||'').trim(),phone=String(data.phone||'').replace(/\D/g,'');if(name.length<1||name.length>30||/[<>\x00-\x1f]/.test(name)||!/^01[016789]\d{7,8}$/.test(phone)||!['sale','lease'].includes(data.inquiry)||!['visit','interest'].includes(data.requestKind)||data.consent!==true||data.transferConsent!==true||data.consentVersion!==CONSENT_VERSION||data.website)return null;const source=data.attribution&&typeof data.attribution==='object'?data.attribution:{};const attribution=cleanParams(source);for(const key of ['first','current'])if(source[key]&&typeof source[key]==='object'){const item=source[key];attribution[key]=sourceRecord({params:item.params,referrer:item.referrerHost?'https://'+item.referrerHost:'',referrerKnown:item.platform!=='unknown',gclid:item.adClick===true,at:item.at});}if(attribution.current)attribution.platform=attribution.current.platform;if(typeof source.firstVisitAt==='string'&&Number.isFinite(Date.parse(source.firstVisitAt)))attribution.firstVisitAt=source.firstVisitAt;return {name,phone,inquiry:data.inquiry,requestKind:data.requestKind,consentVersion:CONSENT_VERSION,transferConsent:true,attribution}}
const enc=new TextEncoder();
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const unb64=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0));
export async function hmac(value,key){const k=await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(await crypto.subtle.sign('HMAC',k,enc.encode(value)))}
export async function encrypt(value,key){const raw=Uint8Array.from(key.match(/.{2}/g)||[],x=>parseInt(x,16));if(raw.length!==32)throw Error('KEY_CONFIG');const k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(value)));return b64(iv)+'.'+b64(bytes)}
export async function decrypt(value,key){const [iv,data]=value.split('.');const k=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/.{2}/g)||[],x=>parseInt(x,16)),'AES-GCM',false,['decrypt']);return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},k,unb64(data))))}
export function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
export async function passwordHash(password,salt){const k=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return b64(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},k,256))}
export async function rateLimit(db,key,limit=8){const row=await db.prepare('INSERT INTO rate_limits (id,count,expires_at) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count').bind(key,Date.now()+900000).first();return row.count<=limit}
export async function cleanup(db){const now=Date.now();await ensureOutbox(db);await db.batch([db.prepare('DELETE FROM delivery_outbox WHERE lead_id IN (SELECT id FROM leads WHERE expires_at <= ?)').bind(now),db.prepare('DELETE FROM leads WHERE expires_at <= ?').bind(now),db.prepare('DELETE FROM events WHERE expires_at <= ?').bind(now),db.prepare('DELETE FROM rate_limits WHERE expires_at <= ?').bind(now)])}
export async function authenticated(request,env){try{if(!env.SESSION_KEY)return false;const token=request.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-cm_session='))?.split('=')[1];if(!token)return false;const [expiry,nonce,sig]=token.split('.');return Number(expiry)>Date.now()&&Number(expiry)<Date.now()+86400000&&equal(sig,await hmac(expiry+'.'+nonce,env.SESSION_KEY))}catch{return false}}

// A single administrator secret is supplied through Cloudflare's encrypted Secret field.
// Runtime keys are randomly generated, wrapped with PBKDF2 + AES-GCM, and kept private.
let runtimeCache;
export async function resolveEnv(env){
 if(env.DATA_KEY&&env.HMAC_KEY&&env.SESSION_KEY&&env.ADMIN_PASSWORD_HASH)return env;
 if(!env.DB||typeof env.ADMIN_PASSWORD!=='string'||env.ADMIN_PASSWORD.length<16)return env;
 if(runtimeCache?.database===env.DB&&runtimeCache.password===env.ADMIN_PASSWORD)return {...env,...runtimeCache.keys};
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS app_config(id TEXT PRIMARY KEY,salt TEXT NOT NULL,payload TEXT NOT NULL)').run();
 let row=await env.DB.prepare("SELECT salt,payload FROM app_config WHERE id='runtime-v1'").first();
 let salt=row?.salt||b64(crypto.getRandomValues(new Uint8Array(24)));
 let derived=await passwordHash(env.ADMIN_PASSWORD,salt);
 let root=[...unb64(derived)].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(!row){
  const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
  const keys={DATA_KEY:[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join(''),HMAC_KEY:random(),SESSION_KEY:random(),ADMIN_PASSWORD_HASH:salt+':'+derived};
  const payload=await encrypt(keys,root);
  await env.DB.prepare("INSERT OR IGNORE INTO app_config(id,salt,payload) VALUES('runtime-v1',?,?)").bind(salt,payload).run();
  row=await env.DB.prepare("SELECT salt,payload FROM app_config WHERE id='runtime-v1'").first();
  if(row.salt!==salt){salt=row.salt;derived=await passwordHash(env.ADMIN_PASSWORD,salt);root=[...unb64(derived)].map(x=>x.toString(16).padStart(2,'0')).join('')}
 }
 const keys=await decrypt(row.payload,root);
 runtimeCache={database:env.DB,password:env.ADMIN_PASSWORD,keys};
 return {...env,...keys};
}

export async function ensureOutbox(db){
 await db.prepare('CREATE TABLE IF NOT EXISTS delivery_outbox(lead_id TEXT PRIMARY KEY,state TEXT NOT NULL DEFAULT \'pending\',attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL,notification TEXT,updated_at INTEGER NOT NULL)').run();
}

