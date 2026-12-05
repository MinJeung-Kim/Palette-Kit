# CodePen 2.0 기능 분석

실행형 프리뷰(#39) 설계에 참고한 벤치마킹 자료다. 외부 서비스를 관찰해 정리한 것이므로 PaletteKit의 결정은 `../../.claude/wiki/decisions/0010-run-preview-sandbox.md`와 `../architecture/system.md`가 기준이다. 맨 아래 "PaletteKit 적용"에 어떤 방식을 가져왔는지 정리했다.

CodePen은 브라우저에서 프런트엔드 코드를 작성하고, 실행 결과를 확인하고, 코드와 결과를 함께 공유하는 서비스다. 작업 단위인 **Pen**은 파일과 폴더, 빌드 설정을 담는다. 공개 예제의 결과를 보면서 구현을 읽고, 복제해 실험할 수 있다는 점이 특징이다.

## 확인한 화면

[CodePen Challenge: Multi-Page View Transition](https://codepen.io/editor/team/codepen/pen/019f677a-1700-70eb-8513-f695fb3c3570?tour=welcome)은 CodePen 팀의 공개 예제다. URL의 `?tour=welcome`은 편집기 안내를 연다. 예제에는 `index.html`, `article.html`, `style.css`가 있으며 미리보기에서 글 목록과 상세 페이지로 이어지는 링크를 볼 수 있다. 비로그인 화면에서 원본 편집 탭에는 **Read Only**, 상단에는 **Use Template**이 표시됐다.

## 주요 작업 흐름

| 기능 | 동작 |
|---|---|
| 편집 | 여러 파일을 탭으로 열고, 편집기와 미리보기의 위치를 조정한다. Omnibar에서 파일과 설정, 명령을 찾을 수 있다. |
| 빌드 | Blocks가 Sass, TypeScript, Markdown 등의 소스를 브라우저용 파일로 변환한다. 빌드 상태와 오류를 확인할 수 있다. |
| 미리보기 | 편집기 안에서 결과를 보고 JavaScript 콘솔을 사용한다. PRO의 Live Preview는 별도 창이나 기기에서도 변경 사항을 반영한다. |
| 저장과 재사용 | 수동 저장과 자동 저장을 지원한다. Fork로 코드와 관련 설정을 복제하고, Use Template으로 파일과 Blocks를 물려받는 새 Pen을 만든다. PRO에서는 이전 버전을 열고 복원할 수 있다. |
| 공유와 배포 | 링크로 공유하거나 외부 페이지에 삽입한다. 공유 링크에 처음 열릴 파일 탭과 화면 배치를 포함할 수 있다. ZIP에는 원본과 마지막 성공 빌드 결과가 담긴다. PRO에서는 별도 웹 주소로 배포할 수 있다. |
| 커뮤니티 | 공개 Pen을 탐색하고, 제작자를 팔로우하거나 댓글을 남기고, 작품을 Collection에 모은다. |

## 왼쪽 사이드바 버튼 7개

| 버튼 | 직접 확인한 항목 |
|---|---|
| **Files** | 파일 트리, 파일 검색, 업로드, 새 파일, 새 폴더. 파일은 편집기 탭으로 열 수 있다. |
| **Blocks** | 빌드 진행 상태와 결과를 표시한다. 예제에서는 Prettier 포맷, Validate 검사, Fingerprint 최적화와 **View Output**이 보였다. **Add Blocks**에서는 Sass, TypeScript, React, Jest 등 다양한 도구를 찾을 수 있다. |
| **AI** | 현재 Pen에 대해 질문을 입력하는 창이다. 코드 작성과 디버깅을 지원하며 PRO 안내가 표시됐다. |
| **Privacy** | 공개 범위, 링크 복사, 공동 작업자 영역이 있다. 예제는 **Public**이었고, 공동 작업자 초대에는 PRO 안내가 표시됐다. |
| **Details** | 생성일과 수정일, 좋아요, 조회수, 라이선스, 댓글 영역이 있다. 댓글을 작성하려면 로그인하라는 안내가 표시됐다. |
| **Assets** | **Your Files**에는 내 에셋 업로드 안내가 있다. 무료 리소스 탭은 **Packages**(npm), **Photos**(Unsplash), **Icons**(Font Awesome), **Fonts**(Google Fonts), **Colors**(HEX 색상), **Patterns**(SVG 배경)이다. |
| **Settings** | 검색이 가능한 설정 창이다. 현재 Pen에 적용하는 항목 3개와 편집기 환경을 조정하는 항목 4개가 있다. |

## Settings 탭 7개

| 적용 범위 | 탭 | 확인한 설정 |
|---|---|---|
| 현재 Pen | **Behavior & Processing** | 첫 저장 후 20초 간격 자동 저장, 미리보기 자동 갱신, 저장 시 배포. 코드 처리 도구는 **View Blocks**에서 관리하며, 저장 시 배포는 이미 배포한 Pen에 적용된다. |
| 현재 Pen | **Code Indentation** | 스페이스 또는 탭을 선택하고 깊이를 1~6으로 지정한다. 예제는 스페이스 2칸이었다. 기존 코드의 들여쓰기를 일괄 정리하려면 Prettier 같은 포맷 도구를 사용한다. |
| 현재 Pen | **Template** | 현재 Pen을 템플릿으로 지정하고 전용 URL을 복사할 수 있다. 새 Pen의 기본 템플릿으로 지정하는 항목도 있다. 예제의 템플릿 설정은 켜져 있었다. |
| 편집기 환경 | **Theme & Fonts** | 사이트 테마, 문법 강조 테마, 글꼴, 글자 크기, 줄 높이를 설정한다. HTML·CSS·JS 예제로 테마를 미리 볼 수 있다. |
| 편집기 환경 | **Features** | 기본·Sublime Text·Vim 키 바인딩, 줄 번호, 자동 줄바꿈, 코드 접기, 괄호와 따옴표 자동 짝 맞춤, 자동완성, AI UI 숨기기, 수정하지 않은 임시 탭의 닫힘 동작을 설정한다. |
| 편집기 환경 | **Layout** | 편집기와 미리보기 함께 보기, 편집기만 보기, 미리보기만 보기를 선택한다. 편집기는 왼쪽·위·오른쪽에 배치할 수 있고 **Minimal UI**는 사이드바와 하단 바 등을 숨긴다. |
| 편집기 환경 | **Snippets** | Emmet 사용 여부를 정하고, 입력한 약어를 HTML 또는 CSS 코드로 펼치는 사용자 스니펫을 등록한다. |

## 무료와 PRO

| 항목 | 무료 | PRO |
|---|---|---|
| 작업 범위 | 공개 Pen 무제한, Pen당 파일 3개 | 개인 플랜별 Pen당 50개(Starter), 150개(Developer), 300개(Super) |
| 공유와 협업 | 공개 Pen 공유 | 비공개 Pen, 공동 작업자 초대 |
| 추가 기능 | 편집기 내 미리보기 | 별도 기기의 Live Preview, 버전 복원, 에셋 호스팅, CodePen AI, 웹 배포 |

무료의 파일 3개 제한은 여러 HTML 페이지나 스타일·스크립트를 나눠 관리할 때 작업 구조에 직접 영향을 준다.

## 확인 범위와 출처

비로그인 상태에서 공개 예제의 사이드바 버튼 7개, Settings 탭 7개, Assets의 무료 리소스 탭을 직접 열었다. 자동 저장, 들여쓰기, 템플릿 지정에는 편집 권한이 필요하다는 안내가 표시됐다. 설정값 변경과 로그인 후 저장, 공동 편집, PRO 기능 실행은 테스트하지 않았다. 기능 지원 여부와 플랜별 한도는 공식 문서를 참고했다.

- [CodePen 공식 문서](https://blog.codepen.io/docs/)
- [Pen 기능과 저장](https://blog.codepen.io/docs/pens/)
- [편집기 화면 배치](https://blog.codepen.io/docs/view-preferences/)
- [공유 링크 옵션](https://blog.codepen.io/docs/pens/sharing/)
- [ZIP 내보내기](https://blog.codepen.io/docs/pens/exporting/)
- [CodePen 공식 요금표](https://codepen.io/pricing)

## PaletteKit 적용 (#39)

| CodePen 방식 | PaletteKit | 이유 |
|---|---|---|
| Pen의 파일이 곧 실행 대상 | 작업 공간 파일을 그대로 실행. 출력 HTML을 완전한 문서로, `preview/wireframe.css` 추가 | 프리뷰와 편집기가 같은 원본을 보게 한다 |
| 편집기 안 미리보기 + JS 콘솔 | 샌드박스 iframe 프리뷰 + 콘솔 패널 | 실행 결과와 오류를 앱 안에서 확인 |
| 미리보기 자동 갱신 설정 | [자동 갱신] 켜기·끄기, 끄면 [▶ 실행] | 무거운·무한 루프 코드를 입력 중에 실행하지 않게 |
| 여러 HTML 페이지 사이 링크 | 작업 공간 HTML 사이 링크 이동, 주소 표시·뒤로·앞으로 | 예제의 `index.html` ↔ `article.html` 흐름 |
| Blocks(Sass·TS 빌드), 빌드 상태 표시 | 빌드하지 않고 "빌드 필요" 안내만 | 브라우저 빌드 도구는 의존성·CSP(`wasm-unsafe-eval`) 비용이 커서 별도 이슈 |
| Live Preview(별도 창) | 새 탭 프리뷰 (실행 결과 동기화 여부는 미정) | 이미 있는 새 탭 기능을 이어 쓴다 |
| 공유 링크에 파일 탭·화면 배치 | 하지 않음 | 공유 링크는 카테고리·HEX만 담는다 (서버 없음, 주소 기록에 코드 남기지 않음) |
| 저장·Fork·버전·공개 범위·댓글 | 하지 않음 | 서버·계정이 필요하다 (ADR 0001) |
| Assets(npm·Unsplash·Google Fonts) | 하지 않음 | 외부 CDN·외부 요청 금지 (CSP·개인정보 규칙) |
| Settings(들여쓰기·테마·레이아웃·Emmet 등) | 이번 범위 밖, 후속 후보 | 실행형 프리뷰와 따로 정할 수 있다 |
