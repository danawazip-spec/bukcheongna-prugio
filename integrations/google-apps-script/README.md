# 북청라 전용 시트·솔라피 연동 준비본

현재 운영 홈페이지에 연결하지 않은 코드입니다. 네이버 전환코드는 추가하지 않습니다.

## 연결 순서

1. 북청라 전용 비공개 구글시트와 새 Apps Script를 생성합니다. 기존 다른 현장 시트·트리거·속성·코드를 수정하지 않습니다.
2. `북청라_신청` 탭에 Code.gs의 HEADERS_ 순서로 머리글을 생성합니다. 연락처 열은 텍스트 형식으로 설정합니다.
3. 시트 ID와 서명용 WEBHOOK_SECRET(무작위 32자 이상)은 새 프로젝트의 Script Properties에 저장합니다. 비밀값을 코드에 적지 않습니다.
4. 소유자로 실행하는 웹 앱으로 배포하고 요청은 HMAC·시각·접수ID로 검증합니다. Google 권한 허용과 공개 웹 앱 접근 설정은 사용자가 확인해야 합니다.
5. Cloudflare Secret에 SHEETS_WEBHOOK_URL, SHEETS_WEBHOOK_SECRET를 등록합니다. 서명 키는 Apps Script와 같아야 합니다. 실제 저장·공개 고지 검수 전 SHEETS_ENABLED는 켜지 않습니다.
6. 운영 API에 전달 대기열·재처리와 상태 조회를 연결한 뒤 활성화합니다. 현재 `_sheet-delivery.js`는 운영 API에서 호출하지 않습니다.
7. 솔라피에서 승인된 채널·관리자 템플릿·정확한 변수를 확인합니다. Google Apps Script 전용 OAuth2 개인 연동을 알림톡 발송 권한만으로 생성하고, Google 공식 OAuth2 라이브러리와 승인 콜백을 사용합니다. SOLAPI_OAUTH_CLIENT_ID, 채널·템플릿 식별자, ALERT_PHONE은 새 Script Properties에 등록합니다. API Key/Secret을 재사용하지 않습니다. ADMIN_TEMPLATE_VARIABLES는 승인 문구에서 실제 쓰는 변수명만 JSON 배열로 저장합니다. 기존 템플릿 ID는 확인 전 입력하지 않습니다.
8. 사용자가 수신번호와 발송 비용을 확인한 후 ADMIN_ALERT_ENABLED를 켭니다. 자동 충전·결제를 추가하지 않습니다. 대체 문자는 별도 요청 전 비활성화합니다.
9. 시트의 일일 purgeExpired 트리거와 기존 DB 만료 삭제를 함께 검수합니다. API 접수와 실제 알림톡 수신을 구분합니다.

## 상태·보안

- 동일 접수ID는 시트에 한 번만 기록합니다. 알림톡 결과가 불확실한 요청은 자동 재발송하지 않습니다.
- 이름·전화번호를 포함한 로그나 서비스 오류 원문을 기록하지 않습니다. 스프레드시트 수식 주입을 방어합니다.
- 고객용 알림톡과 마케팅 메시지는 이 코드에서 보내지 않습니다. 관리자 접수 알림만 준비합니다.
- 이전 DB 고객을 자동으로 소급 전송하지 않습니다.
- Google·솔라피 처리위탁·국외처리 및 보관 정책을 확인하여 홈페이지 고지에 반영한 뒤 고객정보 전송을 엽니다.
- 솔라피 공식 메시지 API 문서(2026-09-17 수정)는 발송 이력 보관을 12개월로 안내합니다. DB/시트의 최대 3개월 정책과 별개이므로 알림톡 본문에 넣는 개인정보 및 서비스 보관 설정을 확인해야 합니다.

공식 근거:
- https://developers.google.com/apps-script/guides/web
- https://solapi.com/developers/api/messages-ata
- https://solapi.com/developers/api/messages
- https://solapi.com/blog/tutorial-script

OAuth2 근거: https://solapi.com/developers/api/oauth2-integration
공식 OAuth2 라이브러리 ID와 버전은 Apps Script 종속성에서 확인합니다. 토큰은 사용자 속성에만 저장하며 공개 코드·로그로 출력하지 않습니다. 30일 미사용 등으로 토큰이 만료되면 재승인이 필요합니다.
