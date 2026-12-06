# 북청라 전용 시트·솔라피 연동

운영 신청 저장 후 전용 전달 대기열에서 비공개 Google Sheets로 전송합니다. 네이버 광고 전환코드는 설치하지 않습니다.

- Script Properties에 시트·채널·템플릿 식별자, 관리자 수신번호, 서명 키를 저장합니다. 공개 코드에는 넣지 않습니다.
- 고객명과 연락처를 지정된 상담 담당자에게 전체 표시합니다. 연락처는 하이픈 형식이며, 문의 유형과 KST 접수일시를 승인 템플릿 변수에 반영합니다.
- 승인 템플릿의 고정 문구는 변경하지 않습니다. 접수일시는 관심내용 변수에 별도 줄로 넣으며, 상담시간 변수는 담당자 확인 후 안내로 유지합니다.
- 알림톡 실패 시 동일 관리자에게 명시적 replacements 문자 1개를 지정합니다. 발신번호는 등록된 대표번호를 사용하며 다른 현장의 템플릿·대체 문자 설정을 바꾸지 않습니다.
- Google 공식 OAuth2 라이브러리 v43은 갱신 전 Client Secret 유무를 검사합니다. 코드의 public-client-placeholder는 실제 비밀키가 아니며 token payload handler에서 반드시 삭제합니다. 토큰은 User Properties에서만 관리하고 User Lock으로 갱신을 직렬화합니다.
- 같은 접수ID는 한 번만 저장·알림 요청합니다. 불확실한 메시지 결과는 자동 재발송하지 않습니다. 시트 저장 재시도는 기존 5분 트리거를 사용합니다.
- DB·시트 상담 데이터는 최대 3개월, 솔라피 발송 이력은 서비스 정책상 1년입니다. 공개 방침에 구분해 안내합니다.
- API 접수와 실제 전달 성공은 구분합니다. 관리자 화면의 발송접수는 최종 수신 확인을 뜻하지 않습니다.

공식 문서: https://solapi.com/developers/api/messages · https://solapi.com/developers/api/messages-disablesms · https://solapi.com/developers/api/oauth2-integration
