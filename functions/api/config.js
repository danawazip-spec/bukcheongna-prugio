import {json,ready,CONSENT_VERSION} from '../_shared.js';
export function onRequestGet({env}){const enabled=ready(env);return json({collectionEnabled:enabled,eventsEnabled:enabled,consentVersion:CONSENT_VERSION,retentionLabel:enabled?`상담 종료 또는 삭제 요청 시 파기, 최대 ${env.RETENTION_DAYS}일`:'온라인 접수 개시 전',privacyNotice:enabled?env.PRIVACY_NOTICE:null})}
