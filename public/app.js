import {attribution,tracking,track,beginAnalytics} from './analytics-client.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const forms=$$('form[data-lead-form]');
let config=null,lastFocus=null;
$('.menu-toggle').addEventListener('click',e=>{const open=e.currentTarget.getAttribute('aria-expanded')!=='true';e.currentTarget.setAttribute('aria-expanded',String(open));e.currentTarget.setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기');$('#navigation').classList.toggle('open',open)});
$$('#navigation a').forEach(a=>a.addEventListener('click',()=>{$('#navigation').classList.remove('open');$('.menu-toggle').setAttribute('aria-expanded','false')}));
function event(name){if(config?.eventsEnabled)track(name)}
$$('[data-action]').forEach(link=>link.addEventListener('click',()=>event(link.dataset.action)));
$$('a[href="tel:16882357"]').forEach(a=>a.addEventListener('click',()=>event('phone_click',{placement:a.closest('section')?.id||a.closest('header,footer')?.tagName.toLowerCase()||'mobile'})));
$$('a[href="#reserve"]').forEach(a=>a.addEventListener('click',()=>{if(a.dataset.kind!=='interest')event('reserve_click')}));
$$('[data-inquiry],[data-kind]').forEach(link=>link.addEventListener('click',()=>{
  const target=link.hash==='#apply'?'top':'bottom';
  const form=forms.find(item=>item.dataset.leadForm===target);
  if(link.dataset.inquiry)form.elements.inquiry.value=link.dataset.inquiry;
  if(link.dataset.kind)form.elements.requestKind.value=link.dataset.kind;
}));
const tabs=$$('[data-plan]');function selectPlan(index){tabs.forEach((t,i)=>{const selected=i===index;t.setAttribute('aria-selected',String(selected));t.tabIndex=selected?0:-1;$('#'+t.getAttribute('aria-controls')).hidden=!selected})}
tabs.forEach((t,index)=>{t.addEventListener('click',()=>selectPlan(index));t.addEventListener('keydown',e=>{let next;if(e.key==='ArrowRight')next=(index+1)%tabs.length;if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;if(e.key==='Home')next=0;if(e.key==='End')next=tabs.length-1;if(next!==undefined){e.preventDefault();selectPlan(next);tabs[next].focus()}})});
function openDialog(dialog){lastFocus=document.activeElement;dialog.showModal();document.body.classList.add('dialog-open')}
function closeDialog(dialog){dialog.close();document.body.classList.remove('dialog-open');lastFocus?.focus()}
$$('dialog').forEach(d=>{d.querySelector('[data-close]').addEventListener('click',()=>closeDialog(d));d.addEventListener('cancel',e=>{e.preventDefault();closeDialog(d)});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog(d)}})});
$$('[data-zoom]').forEach(b=>b.addEventListener('click',()=>{$('#dialog-image').src=b.dataset.zoom;$('#dialog-image').alt=b.dataset.caption;$('#image-caption').textContent=b.dataset.caption;$('.image-scroll').classList.remove('zoomed');openDialog($('#image-dialog'))}));$('#dialog-image').addEventListener('click',()=>$('.image-scroll').classList.toggle('zoomed'));
const escapeText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function privacy(){const retention=config?.retentionLabel||'운영정책 확정 후 안내';return `<h2 id="policy-title">개인정보처리방침</h2><p>개인정보처리자: cm컴퍼니<br>사업자등록번호: 761-61-00492<br>문의: faa665@naver.com / 1688-2357</p><h3>수집 항목 및 이용 목적</h3><p>고객명, 연락처, 문의 유형, 신청 목적, 동의 기록, 실제 전달된 광고 유입정보와 접수시각을 분양·전세 상담 및 방문 안내에 사용합니다. 전달되지 않은 검색어·키워드는 생성하지 않습니다.</p><h3>보유기간</h3><p>${escapeText(retention)}</p><h3>동의 거부 및 삭제 요청</h3><p>동의를 거부할 수 있습니다. 거부 시 온라인 상담 신청은 이용하실 수 없습니다. 전화상담은 별도로 이용하실 수 있습니다. 열람·정정·삭제·처리정지 요청은 위 문의처로 접수해 주세요.</p><h3>처리위탁 및 국외 처리</h3><p>${escapeText(config?.privacyNotice||'저장소와 처리위탁·국외 처리 조건이 확정되기 전에는 온라인 고객정보를 수집하지 않습니다.')}</p><p>처리위탁: Cloudflare, Inc.(접수 시스템·DB), Google LLC(비공개 구글시트 저장·연동 처리), 솔라피 주식회사(SOLAPI) 및 알림톡 전송 사업자(관리자 신청 알림 전달). 상담용 DB와 시트의 보유기간은 최대 3개월입니다. 지정된 상담 담당자에게 고객명·연락처 전체, 문의 유형·신청 목적·접수일시를 알림톡으로 전달하며, 전달 실패 시 같은 담당자에게 문자로 대체 발송합니다.  솔라피의 메시지 내용·수신번호·발송결과 등 통신이력은 제공업체 정책에 따라 발송일부터 1년 보관됩니다. 해당 기록은 상담용 고객 DB와 구분합니다.</p>${transfer().replace('<h2 id="policy-title">개인정보 국외이전 안내</h2>','<h3>국외이전 상세</h3>')}<h3>방문·광고 성과 통계</h3><p>방문 통계는 원본 IP·전체 User-Agent·전체 Referrer URL을 저장하지 않습니다. 무작위 브라우저 식별값과 방문 세션을 사용하고, 서버에는 해시한 식별값·매체 분류·기기 구분·접속 및 클릭 시각을 최대 90일 보관합니다. 개인을 식별하지 않는 일자·시간·매체별 합계는 서비스 통계용으로 보관합니다. 브라우저 저장소 삭제·차단 및 기기 변경에 따라 순 방문 추정치가 달라질 수 있습니다. 관리자·검수·식별 가능한 봇을 제외하며 완전한 봇 탐지를 보장하지 않습니다. 수집 전 기간은 소급 집계하지 않습니다. 광고 상담 버튼 클릭, 스크롤 도달, 신청 양식 노출·입력 시작·제출 및 오류 여부를 같은 방식으로 집계합니다. 행동 집계에는 이름, 연락처 또는 입력 내용을 담지 않습니다. 유입경로는 실제 전달된 UTM·광고 파라미터·Referrer 호스트만 분류하며 검색어를 임의로 생성하지 않습니다.</p><h3>보호조치</h3><p>관리자 인증, 전송 암호화, 조회 권한 제한, 최소한의 수집, 보유기간에 따른 파기를 적용합니다. 상담 목적 외 광고성 마케팅 동의는 이 동의에 포함하지 않습니다.</p><p>시행일: 온라인 접수 개시일 / 방침 버전: ${escapeText(config?.consentVersion||'접수 개시 전')}</p>`}
function transfer(){return `<h2 id="policy-title">개인정보 국외이전 안내</h2><p>이전받는 자: Cloudflare, Inc.<br>문의: privacyquestions@cloudflare.com<br>저장 국가: 미국 (전용 D1 데이터베이스)</p><h3>이전 항목·시기·방법</h3><p>고객명, 연락처, 문의 유형, 신청 목적, 동의 기록, 실제 전달된 광고 유입정보와 접수시각을 신청 시 HTTPS 통신으로 전송합니다. 고객 신청내용은 추가로 암호화해 보관합니다.</p><h3>목적 및 보유기간</h3><p>상담 접수 시스템 운영·저장 위탁 목적이며, 상담 종료 또는 삭제 요청 시 파기하고 최대 3개월 이내에 삭제합니다. 데이터베이스는 미국 관할로 생성했습니다. 요청 처리는 Cloudflare의 국제 네트워크를 사용하며, 미국 이외 지역에서도 서버 처리가 이루어질 수 있습니다.</p><h3>Google Sheets·Apps Script 연동</h3><p>이전받는 자: Google LLC(문의: googlekrsupport@google.com). 미국 기업의 글로벌 서버에서 처리되며, 현재 사용하는 계정에서는 저장·처리 국가를 특정 국가로 고정할 수 없습니다. Google은 거주 국가 외 서버에서 정보를 처리할 수 있다고 안내합니다. 고객명, 연락처, 문의 유형, 신청 목적, 실제 전달된 유입정보, 접수·파기 예정시각과 처리 상태를 신청 저장 후 HTTPS로 전송하여 비공개 시트에 기록합니다. 상담 목적의 보유기간은 최대 3개월이며 보유기간 만료 시 정기 파기합니다.</p><h3>거부 방법 및 영향</h3><p>동의란을 선택하지 않으면 국외이전을 거부할 수 있습니다. 거부 시 온라인 신청이 제한되며 1688-2357 전화상담을 이용하실 수 있습니다. 동의 철회·삭제 요청: faa665@naver.com.</p><p>백업 복구 기록에는 서비스의 복구 보존기간 동안 삭제 전 기록이 남을 수 있으며, 상담용 조회·이용은 차단합니다.</p>`}
$$('[data-policy]').forEach(b=>b.addEventListener('click',()=>{$('#policy-content').innerHTML=b.dataset.policy==='privacy'?privacy():b.dataset.policy==='transfer'?transfer():`<h2 id="policy-title">홈페이지 이용 및 광고 안내</h2><p>본 사이트는 cm컴퍼니가 운영하는 독립 광고 홈페이지입니다. 시행사·시공사 및 현장 공식 홈페이지와 무관합니다.</p><p>전세는 사용자 제공 최신 정보에 따라 사업주체 직접 공급으로 안내합니다. 본 홈페이지의 상담 신청은 계약 체결 또는 방문시간 확정을 의미하지 않습니다.</p><p>원본 자료의 CG·견본주택 사진·평면도는 이해를 돕기 위한 것으로 실제와 차이가 있을 수 있습니다. 계약조건, 시설 사양, 옵션과 호실 현황은 계약 전 관계자에게 확인해 주세요.</p><p>교통·학교·주변 개발계획은 관계기관 사정에 따라 변경될 수 있습니다. 문의: 1688-2357 / faa665@naver.com.</p>`;openDialog($('#policy-dialog'))}));
const sentMilestones=new Set();
function milestone(name){
  if(!config?.eventsEnabled||sentMilestones.has(name))return;
  sentMilestones.add(name);
  event(name);
}

function measureScroll(){
  const height=document.documentElement.scrollHeight-innerHeight;
  if(height<=0||scrollY<=0)return;
  const depth=scrollY/height*100;
  for(const threshold of [25,50,75,90]){
    if(depth>=threshold)milestone('scroll_'+threshold);
  }
}

function observeForms(){
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.isIntersecting)milestone('form_view_'+entry.target.closest('form').dataset.leadForm);
      }
    });
    forms.forEach(form=>observer.observe(form.querySelector('legend')));
  }
  window.addEventListener('scroll',measureScroll,{passive:true});
}

function buttonText(form){
  return form.dataset.leadForm==='top'?'최신 계약조건 안내받기':'상담 신청하기';
}

async function loadConfig(){
  try{
    const response=await fetch('/api/config',{cache:'no-store'});
    if(!response.ok)throw Error();
    config=await response.json();
    if(config.collectionEnabled){
      beginAnalytics();
      observeForms();
    }
    for(const form of forms){
      const submit=form.querySelector('[data-submit-lead]');
      submit.disabled=!config.collectionEnabled;
      submit.textContent=config.collectionEnabled?buttonText(form):'온라인 접수 준비 중';
      form.querySelector('[data-form-status]').textContent=config.collectionEnabled
        ?'담당자가 확인 후 연락드립니다.'
        :'온라인 접수는 준비 중입니다. 1688-2357로 문의해 주세요.';
      if(config.collectionEnabled){
        form.querySelector('[data-collection-summary]').append(document.createTextNode(' · 보유기간: '+config.retentionLabel));
      }
    }
  }catch{
    for(const form of forms){
      form.querySelector('[data-submit-lead]').textContent='온라인 접수 준비 중';
      form.querySelector('[data-form-status]').textContent='온라인 접수 연결을 확인할 수 없습니다. 1688-2357로 문의해 주세요.';
    }
  }
}

let sending=false;
for(const form of forms){
  const placement=form.dataset.leadForm;
  const submit=form.querySelector('[data-submit-lead]');
  const status=form.querySelector('[data-form-status]');
  let invalidAttempt=false;
  form.addEventListener('input',()=>milestone('form_start_'+placement));
  submit.addEventListener('click',()=>event('form_submit_'+placement));
  form.addEventListener('invalid',()=>{
    if(invalidAttempt)return;
    invalidAttempt=true;
    event('form_invalid_'+placement);
    setTimeout(()=>{invalidAttempt=false},0);
  },true);

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(sending||!config?.collectionEnabled)return;
    if(!form.reportValidity())return;
    const phone=form.elements.phone.value.replace(/\D/g,'');
    if(!/^01[016789]\d{7,8}$/.test(phone)){
      event('form_invalid_'+placement);
      status.textContent='휴대전화번호를 확인해 주세요.';
      status.className='form-status error';
      form.elements.phone.focus();
      return;
    }

    sending=true;
    const buttons=forms.map(item=>item.querySelector('[data-submit-lead]'));
    buttons.forEach(button=>{button.disabled=true});
    submit.textContent='접수 중…';
    status.textContent='';
    try{
      const data=Object.fromEntries(new FormData(form));
      data.consent=form.elements.consent.checked;
      data.transferConsent=form.elements.transferConsent.checked;
      data.attribution=attribution;
      data.analytics=await tracking();
      data.consentVersion=config.consentVersion;
      data.requestId=crypto.randomUUID();
      const response=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      const result=await response.json();
      if(!response.ok||!result.saved)throw Error(result.message||'접수되지 않았습니다. 잠시 후 다시 시도해 주세요.');
      status.className='form-status success';
      status.textContent=result.duplicate?'이미 접수된 신청입니다. 담당자 확인 후 안내드립니다.':'신청이 접수되었습니다. 담당자가 확인 후 연락드립니다.';
      if(!result.duplicate)document.dispatchEvent(new CustomEvent('consultation-saved',{detail:{kind:data.requestKind,receipt:result.receipt}}));
      form.reset();
    }catch(error){
      event('form_error_'+placement);
      status.className='form-status error';
      status.textContent=error.message+' 전화상담: 1688-2357';
    }finally{
      sending=false;
      buttons.forEach(button=>{button.disabled=false});
      submit.textContent=buttonText(form);
    }
  });
}
loadConfig();
if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('js-motion');const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08});$$('.reveal').forEach(e=>observer.observe(e))}
