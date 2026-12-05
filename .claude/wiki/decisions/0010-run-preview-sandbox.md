# 0010. 실행형 프리뷰: opaque origin 샌드박스에서 작업 공간 실행

- 상태: 채택

## 배경
편집기에서 작업 공간 파일을 고쳐도 프리뷰는 앱이 그리는 React 와이어프레임만 보여 준다 (#34, ADR 0006). 사용자는 CodePen처럼 고친 HTML·CSS·JS가 옆 프리뷰에 바로 실행되기를 원한다 (#39, `docs/references/codepen-feature-analysis.md`).

같은 출처에서 사용자·AI 코드를 실행하면 그 코드가 API 키 저장소(sessionStorage·localStorage·IndexedDB)와 앱 DOM에 닿는다. 앱 CSP(`script-src 'self'`, Trusted Types)는 인라인 스크립트와 `srcdoc` 문자열 대입도 막는다. 서버는 두지 않는다 (ADR 0001).

## 결정
- 작업 공간 파일이 곧 실행 대상이다 (CodePen의 Pen 파일). 출력 파일 `preview/<카테고리>.html`을 완전한 HTML 문서로 만들고, 지금 와이어프레임 모양을 내는 `preview/wireframe.css`(`--pk-*` 변수 사용)를 출력 파일로 더한다. 처음 실행 화면은 지금 와이어프레임과 같다.
- 실행은 앱 번들에 들어 있는 실행용 페이지(`runner.html`)에서 한다. 앱은 이 페이지를 `sandbox="allow-scripts"` iframe으로 연다. `allow-same-origin`을 주지 않으므로 실행용 페이지는 opaque origin(`null`)이 되어 앱 출처의 저장소·DOM에 접근하지 못한다. 별도 도메인·서버가 필요 없다.
- 실행용 페이지는 자체 CSP를 쓴다: 인라인 스크립트·`data:` 모듈을 허용하고 `connect-src 'none'`으로 외부 요청을 막는다. 앱 CSP는 바꾸지 않는다 (`frame-src 'self'`만 명시).
- 앱은 작업 공간 파일과 실행할 HTML 경로를 `postMessage`로 실행용 페이지에 넘긴다. 실행용 페이지가 `core/runDocument`로 실행 문서 하나를 만든다: CSS는 `<style>`로, 스크립트는 인라인으로, ES 모듈 사이의 상대 경로 import와 이미지는 `data:` URL로 바꾸고, 안쪽 iframe의 `srcdoc`에 넣는다. 앱 출처에서는 사용자 HTML을 파싱하지 않는다. `DOMParser`는 Trusted Types 대상이고 앱 CSP(`trusted-types 'none'`)는 정책을 허용하지 않기 때문이다.
- 실행 코드의 `console`·처리되지 않은 오류·작업 공간 HTML 사이 링크 이동은 `postMessage`로 앱에 알린다. 앱은 `event.source`가 실행용 iframe인 메시지만 받고 zod로 검증한다.
- CodePen의 "미리보기 자동 갱신"처럼 편집하면 짧은 지연 뒤 다시 실행하고, 끌 수 있다. CSS만 바뀌면 문서를 다시 실행하지 않고 스타일만 바꾼다.
- 새 탭 프리뷰도 같은 방식으로 실행한다. 작업 공간 탭이 만든 실행 문서를 같은 출처 `BroadcastChannel`로 넘긴다 (메모리만). React 와이어프레임은 지운다.
- 출력 HTML은 아래 편집기의 스타일 탭과 무관하게 늘 실행되는 CSS를 연결한다. SCSS·Tailwind용 마크업은 [프로젝트 생성] ZIP에서만 만든다.
- 실행 코드의 `alert`·`confirm`·`prompt`는 허용하지 않는다 (`allow-modals` 미사용).
- 빌드(SCSS·TypeScript·Tailwind, CodePen Blocks)는 하지 않는다. 빌드가 필요한 파일을 연결하면 프리뷰에 안내한다.
- 실행용 스크립트는 classic 스크립트로 빌드한다. opaque origin에서 module 스크립트를 불러오면 CORS로 막히기 때문이다 (#39 기술 검증).

## 검토한 대안
- 앱 CSP에 `'unsafe-inline'`을 더하고 같은 출처 `srcdoc`로 실행: 실행 코드가 API 키에 닿는다. 앱의 XSS 방어가 무너진다.
- 별도 도메인(실행 전용 하위 도메인) 실행: 출처 분리는 더 강하지만 CloudFront·인증서·DNS가 하나 더 필요하다. opaque origin으로 같은 효과를 얻으므로 지금은 쓰지 않는다. 같은 프로세스 공유(무한 루프·사이드 채널)가 문제가 되면 다시 검토한다.
- 서버(실행 환경·프록시): Zero-Backend(ADR 0001)를 깨고 비용이 생긴다. 이 기능에 서버는 필요 없다.
- WebContainers: 라이선스·특수 헤더(COOP/COEP)·외부 CDN이 필요하다.
- 실행용 페이지 안에서 `blob:` URL로 하위 리소스 연결: opaque origin의 `blob:null` URL은 하위 리소스로 불러올 수 없다 (#39 기술 검증). 인라인·`data:` URL로 대신한다.
- 출력 HTML을 그대로 두고 실행만 붙이기: 지금 출력 HTML은 요약 조각이고 `tokens.css`에는 변수만 있어 스타일 없는 화면이 나온다.

## 결과
- ADR 0006의 "프리뷰는 앱이 그리는 와이어프레임만"과 "AI 생성 코드를 실행하는 프리뷰는 하지 않는다"를 대체한다. 실행은 이 샌드박스 안에서만 한다.
- 규칙 변경: `rules/security.md`("AI 응답 처리"·"프리뷰 새 탭"·새 "실행형 프리뷰" 절), `rules/frontend.md`("프리뷰"·디렉토리), `rules/privacy.md`(작업 공간 파일의 실행용 iframe 전달).
- 배포: 실행용 경로에 앱과 다른 CSP를 걸어야 한다 (CloudFront 경로별 응답 헤더 정책, `docs/architecture/infrastructure.md`).
- 한계: 실행 코드는 앱과 같은 프로세스에서 돌 수 있어 무한 루프가 앱 탭 전체를 멈출 수 있다. 자동 갱신 끄기와 안내로 대응한다. 실행 코드는 외부 리소스(CDN·폰트·API)를 쓸 수 없다.
- 기술 검증(Chromium): opaque origin 실행, 인라인·`data:` 모듈 실행, sessionStorage·상위 DOM·외부 요청·상위 창 이동 차단을 확인했다. Safari·Firefox는 구현 단계에서 확인한다.
