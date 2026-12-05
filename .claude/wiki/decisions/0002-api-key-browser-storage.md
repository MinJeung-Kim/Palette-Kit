# 0002. BYOK API 키의 브라우저 저장 예외

- 상태: 대체됨(0011)

## 배경
하네스 기본 규칙은 인증 토큰·개인정보를 `localStorage`·`sessionStorage`에 저장하지 않는다. 그러나 BYOK 구조에서는 키를 보관할 서버가 없고, 작업 중 새로고침(F5)할 때마다 키를 다시 입력하게 하면 사용성이 크게 떨어진다.

## 결정
- 기본: `sessionStorage`에 저장한다. 새로고침에는 유지되고 탭을 닫으면 사라진다.
- 선택: 사용자가 "내 기기에 키 기억하기"를 체크한 경우에만 Web Crypto API AES-GCM(256비트)으로 암호화해 `localStorage`에 저장한다. 탭을 닫아도 유지된다.
- 암호화 키: 추출 불가(non-extractable) `CryptoKey`로 만들어 IndexedDB에 둔다. 암호화마다 새 12바이트 IV를 쓰고 IV와 암호문만 `localStorage`에 둔다.
- 상단 바의 [키 즉시 삭제]는 키가 저장돼 있는 동안 늘 보이고, 모든 저장 위치(세션, 암호문, 암호화 키, 메모리)를 함께 지운다.
- 이 예외는 `ApiKeyVault`의 AI API 키에만 적용한다.

## 검토한 대안
- 메모리만 사용: 가장 안전하지만 새로고침마다 재입력해야 한다.
- 평문 `localStorage`: 편하지만 디스크에 평문이 남는다.
- 사용자 비밀번호로 암호화 키 생성(PBKDF2): 키가 저장되지 않아 더 안전하지만, 열 때마다 비밀번호를 입력해야 해 "기억하기"의 의미가 줄어든다.

## 결과
- 같은 출처에서 실행되는 스크립트(XSS, 악성 의존성)는 키를 읽을 수 있다. 암호화는 디스크 평문 노출을 줄일 뿐 XSS를 막지 못한다. 그래서 CSP `connect-src` 제한, `innerHTML` 금지, AI 코드 실행 금지가 함께 필요하다.
- 관련 규칙: `rules/security.md` "BYOK API 키", `rules/privacy.md` "저장"
- 출처: `docs/architecture_design.html` §5.2, 사용자가 제공한 키 보관 표(기본 모드 / 내 기기 기억), `docs/architecture/data.md` "API 키 보관"
