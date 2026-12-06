import {resolveEnv,json,authenticated,sameOrigin} from '../../_shared.js';
import {drainOutbox} from '../../_delivery-outbox.js';
export async function onRequestPost({request,env}){
 try{env=await resolveEnv(env)}catch{return json({},503)}
 if(!sameOrigin(request)||!await authenticated(request,env))return json({},403);
 try{return json(await drainOutbox(env))}catch{return json({message:'시트 전송 결과를 확인해 주세요.'},503)}
}
