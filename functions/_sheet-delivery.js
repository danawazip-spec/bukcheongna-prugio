import {hmac} from './_shared.js';

// Server only. Kept disabled until the dedicated destination and privacy notice are verified.
export async function deliverToSheet(env,leadRecord,fetcher=fetch){
 if(env.SHEETS_ENABLED!=='true')return {state:'disabled'};
 const url=env.SHEETS_WEBHOOK_URL,secret=env.SHEETS_WEBHOOK_SECRET;
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url||'')||typeof secret!=='string'||secret.length<32)return {state:'configuration_required'};
 const data=JSON.stringify({...leadRecord,project:'bukcheongna-prugio'}),timestamp=Date.now();
 const signature=await hmac(timestamp+'.'+data,secret);
 try{
  const response=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({timestamp,data,signature}),signal:AbortSignal.timeout(20000)});
  const result=await response.json();
  if(!response.ok||result.saved!==true||result.id!==leadRecord.id)return {state:'unconfirmed',notification:['NOT_CONFIGURED','INVALID_REQUEST','UNAUTHORIZED','INVALID_LEAD','PROCESSING_UNCONFIRMED'].includes(result.code)?result.code:'unconfirmed'};
  return {state:'saved',notification:result.notification||'not_requested'};
 }catch{return {state:'unconfirmed'}}
}
