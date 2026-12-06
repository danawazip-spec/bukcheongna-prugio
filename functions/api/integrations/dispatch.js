import {resolveEnv,json,hmac,equal,rateLimit} from '../../_shared.js';
import {drainOutbox} from '../../_delivery-outbox.js';

// Only the private Apps Script retry trigger can authenticate here. No customer data returned.
export async function onRequestPost({request,env}){
 const timestamp=request.headers.get('X-Dispatch-Time'),signature=request.headers.get('X-Dispatch-Signature');
 if(!env.SHEETS_WEBHOOK_SECRET||!timestamp||!/^[0-9]{13}$/.test(timestamp)||Math.abs(Date.now()-Number(timestamp))>60000||!equal(signature,await hmac(timestamp+'.dispatch',env.SHEETS_WEBHOOK_SECRET)))return json({},403);
 if(env.SHEETS_ENABLED!=='true')return json({enabled:false});
 try{
  env=await resolveEnv(env);
  if(!await rateLimit(env.DB,'dispatch:'+Math.floor(Date.now()/900000),4))return json({},429);
  return json(await drainOutbox(env));
 }catch{return json({completed:false},503)}
}
