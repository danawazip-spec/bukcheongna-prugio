// Install only in a NEW, private Bukcheongna Apps Script project.
// All credentials belong in Script Properties, never in this source.
var HEADERS_=['접수ID','접수일시','파기예정','현장명','고객명','연락처','문의유형','신청목적','유입정보','관리자알림상태','발송그룹ID','처리시각','유입플랫폼','최초유입경로','신청유입경로','광고캠페인','광고그룹','광고소재','광고키워드'];
function initializeBukcheongna(){
 var properties=PropertiesService.getScriptProperties();
 if(!properties.getProperty('SPREADSHEET_ID'))throw Error('SPREADSHEET_ID_REQUIRED');
 properties.setProperties({ADMIN_TEMPLATE_VARIABLES:JSON.stringify(['#{현장명}','#{유입구분}','#{고객명}','#{연락처}','#{관심내용}','#{상담시간}'])});
 if(!properties.getProperty('WEBHOOK_SECRET'))properties.setProperty('WEBHOOK_SECRET',Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,''));
 if(!properties.getProperty('ADMIN_ALERT_ENABLED'))properties.setProperty('ADMIN_ALERT_ENABLED','false');
 var book=SpreadsheetApp.openById(properties.getProperty('SPREADSHEET_ID'));
 book.setSpreadsheetTimeZone('Asia/Seoul');
 var sheet=book.getSheetByName('북청라_신청');if(!sheet)throw Error('SHEET_NOT_CONFIGURED');
 sheet.getRange(1,1,1,HEADERS_.length).setValues([HEADERS_]);sheet.getRange('F2:F1000').setNumberFormat('@');
 var exists=ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='purgeExpired'});
 if(!exists)ScriptApp.newTrigger('purgeExpired').timeBased().everyDays(1).atHour(3).inTimezone('Asia/Seoul').create();
 if(!ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='retryPending'}))ScriptApp.newTrigger('retryPending').timeBased().everyMinutes(5).create();
 return '북청라 초기 설정 완료. 알림 발송은 아직 비활성화 상태입니다.';
}
function json_(value){if(value.code)console.warn(value.code);return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON)}
function props_(){return PropertiesService.getScriptProperties().getProperties()}
function safe_(value){var text=String(value==null?'':value);return /^[=+\-@\t\r]/.test(text)?"'"+text:text}
function equal_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;var n=0;for(var i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
function signature_(message,secret){return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(message,secret,Utilities.Charset.UTF_8)).replace(/=+$/,'')}
function sheet_(p){var book=SpreadsheetApp.openById(p.SPREADSHEET_ID),sheet=book.getSheetByName('북청라_신청');if(!sheet)throw Error('SHEET_NOT_CONFIGURED');return sheet}
function doGet(){return json_({service:'bukcheongna-intake',accepts:'POST'})}
function doPost(e){
 var p=props_(),lock=LockService.getScriptLock();
 try{
  if(!p.WEBHOOK_SECRET||p.WEBHOOK_SECRET.length<32||!p.SPREADSHEET_ID)return json_({saved:false,code:'NOT_CONFIGURED'});
  var raw=e&&e.postData&&e.postData.contents;if(!raw||raw.length>16000)return json_({saved:false,code:'INVALID_REQUEST'});
  var envelope=JSON.parse(raw);
  if(!Number.isFinite(envelope.timestamp)||Math.abs(Date.now()-envelope.timestamp)>300000||typeof envelope.data!=='string'||!equal_(envelope.signature,signature_(envelope.timestamp+'.'+envelope.data,p.WEBHOOK_SECRET)))return json_({saved:false,code:'UNAUTHORIZED'});
  var lead=JSON.parse(envelope.data);
  if(lead.project!=='bukcheongna-prugio'||!/^[-a-zA-Z0-9]{16,80}$/.test(lead.id||'')||!/^01[016789]\d{7,8}$/.test(lead.phone||'')||typeof lead.name!=='string'||lead.name.length<1||lead.name.length>30||!['sale','lease'].includes(lead.inquiry)||!['visit','interest'].includes(lead.requestKind)||!Number.isFinite(lead.createdAt)||!Number.isFinite(lead.expiresAt)||lead.expiresAt<=Date.now()||lead.expiresAt>lead.createdAt+90*86400000)return json_({saved:false,code:'INVALID_LEAD'});
  lock.waitLock(25000);
  var sheet=sheet_(p),rows=sheet.getLastRow(),existing=rows>1?sheet.getRange(2,1,rows-1,1).createTextFinder(lead.id).matchEntireCell(true).findNext():null;
  if(existing)return json_({saved:true,id:lead.id,duplicate:true,notification:sheet.getRange(existing.getRow(),10).getDisplayValue()});
  var row=[lead.id,new Date(lead.createdAt).toISOString(),new Date(lead.expiresAt).toISOString(),'북청라 푸르지오 트레시엘',safe_(lead.name),lead.phone.replace(/^(01[016789])(\d{3,4})(\d{4})$/,'$1-$2-$3'),lead.inquiry==='sale'?'분양':'전세',lead.requestKind==='visit'?'방문예약':'관심등록',safe_(JSON.stringify(lead.attribution||{})),'미요청','',''];
  var a=lead.attribution||{},current=a.current||{},parameters=current.params||a;
  row.push(safe_(current.platform||a.platform||'출처 미확인'),safe_(a.first?JSON.stringify(a.first):''),safe_(a.current?JSON.stringify(a.current):''),safe_(parameters.utm_campaign||parameters.n_campaign||''),safe_(parameters.utm_adgroup||parameters.n_ad_group||''),safe_(parameters.utm_content||parameters.n_ad||''),safe_(parameters.n_keyword||parameters.utm_term||''));
  sheet.appendRow(row);SpreadsheetApp.flush();var rowIndex=sheet.getLastRow();
  if(p.ADMIN_ALERT_ENABLED!=='true')return json_({saved:true,id:lead.id,notification:'미요청'});
  var result=sendAdmin_(p,lead,sheet,rowIndex);
  return json_({saved:true,id:lead.id,notification:result});
 }catch{return json_({saved:false,code:'PROCESSING_UNCONFIRMED'})}
 finally{if(lock.hasLock())lock.releaseLock()}
}
function sendAdmin_(p,lead,sheet,rowIndex){
 var required=['SOLAPI_OAUTH_CLIENT_ID','SOLAPI_KAKAO_PFID','SOLAPI_ADMIN_TEMPLATE_ID','ALERT_PHONE','ADMIN_TEMPLATE_VARIABLES'];
 if(required.some(function(k){return !p[k]})||!/^01[016789]\d{7,8}$/.test(p.ALERT_PHONE)){
  sheet.getRange(rowIndex,10).setValue('설정필요');return '설정필요';
 }
 var notifyName=lead.name,notifyPhone=lead.phone.replace(/^(01[016789])(\d{3,4})(\d{4})$/,'$1-$2-$3');
 var receivedAt=Utilities.formatDate(new Date(lead.createdAt),'Asia/Seoul','yyyy-MM-dd HH:mm:ss')+' (KST)',inquiry=lead.inquiry==='sale'?'분양':'전세',kind=lead.requestKind==='visit'?'방문예약':'관심등록';
 var fallback='[북청라 푸르지오 트레시엘 '+kind+']\n고객명: '+notifyName+'\n연락처: '+notifyPhone+'\n문의유형: '+inquiry+'\n접수일시: '+receivedAt;
 var available={'#{현장명}':'북청라 푸르지오 트레시엘','#{고객명}':notifyName,'#{연락처}':notifyPhone,'#{유입구분}':'홈페이지','#{관심내용}':inquiry+' / '+kind+'\n접수일시: '+receivedAt,'#{상담시간}':'담당자 확인 후 안내'},variables={};
 var selected;try{selected=JSON.parse(p.ADMIN_TEMPLATE_VARIABLES)}catch{sheet.getRange(rowIndex,10).setValue('설정필요');return '설정필요'}
 if(!Array.isArray(selected)||selected.length===0||selected.some(function(k){return !Object.prototype.hasOwnProperty.call(available,k)})){sheet.getRange(rowIndex,10).setValue('설정필요');return '설정필요'}
 selected.forEach(function(k){variables[k]=available[k]});
 var service;try{service=getSolapiService_();if(!service.hasAccess())throw Error('REAUTHORIZE')}catch{sheet.getRange(rowIndex,10).setValue('재승인필요');return '재승인필요'}
 // API acceptance is not a delivery receipt. Never automatically resend ambiguous requests.
 sheet.getRange(rowIndex,10).setValue('요청중');SpreadsheetApp.flush();
 try{
  var response=UrlFetchApp.fetch('https://api.solapi.com/messages/v4/send-many/detail',{method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+service.getAccessToken()},payload:JSON.stringify({messages:[{to:p.ALERT_PHONE,from:'16882357',replacements:[{to:p.ALERT_PHONE,from:'16882357',type:'LMS',text:fallback}],kakaoOptions:{pfId:p.SOLAPI_KAKAO_PFID,templateId:p.SOLAPI_ADMIN_TEMPLATE_ID,variables:variables,disableSms:false},customFields:{leadId:lead.id}}],allowDuplicates:false}),muteHttpExceptions:true});
  var status=response.getResponseCode(),body=JSON.parse(response.getContentText()),groupId=body.groupInfo&&body.groupInfo.groupId;
  var state=status>=200&&status<300&&groupId&&!(body.failedMessageList&&body.failedMessageList.length)?'발송접수':'발송실패';
  sheet.getRange(rowIndex,10,1,3).setValues([[state,groupId||'',new Date().toISOString()]]);return state;
 }catch{sheet.getRange(rowIndex,10).setValue('결과확인필요');return '결과확인필요'}
}
function authorizeSolapi(){var service=getSolapiService_();if(service.hasAccess()){console.log('솔라피 승인 완료');return}console.log(service.getAuthorizationUrl())}
function getSolapiService_(){
 // OAuth2 v43 validates a nonempty secret locally on refresh. This placeholder is removed before transmission.
 var clientId=props_().SOLAPI_OAUTH_CLIENT_ID;if(!clientId)throw Error('OAUTH_CLIENT_ID_REQUIRED');
 return OAuth2.createService('bukcheongna-solapi').setAuthorizationBaseUrl('https://api.solapi.com/oauth2/v1/authorize').setTokenUrl('https://api.solapi.com/oauth2/v1/access_token').setClientId(clientId).setClientSecret('public-client-placeholder').setTokenPayloadHandler(function(payload){delete payload.client_secret;return payload}).generateCodeVerifier().setScope('personal').setCallbackFunction('authCallback').setPropertyStore(PropertiesService.getUserProperties()).setLock(LockService.getUserLock());
}
function authCallback(request){var ok=getSolapiService_().handleCallback(request);return HtmlService.createHtmlOutput(ok?'북청라 솔라피 연동 승인을 완료했습니다. 이 창을 닫아 주세요.':'승인을 완료하지 못했습니다.')}
function retryPending(){
 var p=props_();if(!p.WEBHOOK_SECRET)return;
 var timestamp=String(Date.now());
 var response=UrlFetchApp.fetch('https://bukcheongna-prugio.pages.dev/api/integrations/dispatch',{method:'post',headers:{'X-Dispatch-Time':timestamp,'X-Dispatch-Signature':signature_(timestamp+'.dispatch',p.WEBHOOK_SECRET)},muteHttpExceptions:true});
 if(response.getResponseCode()>=400)throw Error('DISPATCH_FAILED_'+response.getResponseCode());
}
function purgeExpired(){
 var lock=LockService.getScriptLock();lock.waitLock(25000);
 try{var sheet=sheet_(props_()),last=sheet.getLastRow();if(last<2)return;var expiry=sheet.getRange(2,3,last-1,1).getDisplayValues();for(var i=expiry.length-1;i>=0;i--){var time=Date.parse(expiry[i][0]);if(Number.isFinite(time)&&time<=Date.now())sheet.deleteRow(i+2)}}finally{lock.releaseLock()}
}

function verifySigning(){console.log(signature_('북청라.test','synthetic-signing-test')==='FZuqJnUhU2v6iT8FQtXHRRpGcNfw9iIvmv048DbAxzk'?'SIGNING_OK':'SIGNING_MISMATCH')}

function checkSolapiAuth(){var s=getSolapiService_(),ok=s.hasAccess(),err=String(s.getLastError());console.log(JSON.stringify({authorized:ok,error:err.replace(/[A-Za-z0-9_-]{24,}/g,'[redacted]')}))}

function updateAttributionHeaders(){var sheet=sheet_(props_());sheet.getRange(1,1,1,HEADERS_.length).setValues([HEADERS_]);console.log('유입정보 열 7개 추가 완료. 기존 고객 행은 변경하지 않았습니다.')}
