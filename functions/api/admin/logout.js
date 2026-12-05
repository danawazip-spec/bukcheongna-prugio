import {json,sameOrigin} from '../../_shared.js';
export function onRequestPost({request}){if(!sameOrigin(request))return json({},403);return json({ok:true},200,{'Set-Cookie':'__Host-cm_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'})}
