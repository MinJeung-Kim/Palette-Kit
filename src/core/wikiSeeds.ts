// 앱에 들어 있는 기본 wiki 문서 8종. AI 추천의 근거로만 쓰고 화면에는 보여 주지 않는다 (docs/architecture/data.md "앱 내장 Wiki 문서").
// 05~08의 원본은 docs/references/color-kit.md다. 컨텍스트 예산을 아끼려고 표 정렬 공백·팬톤 유사색 열·코드 표시를 뺐다.
// 본문의 "적용 카테고리" 줄은 연관도 점수(본문에 카테고리 코드 포함)에 쓰이므로 지우지 않는다.

import type { WikiDoc } from '@/types/palettekit';

const COLOR_RULES = `# 01. 공통 배색 규칙

적용 카테고리: landing · dashboard · poster · mobile (모든 화면 공통)

## 60-30-10 비율
- 60% 바탕(background, 카드·패널 면 surface 포함): 화면 분위기를 정한다. 채도를 낮게 둔다.
- 30% 주조색(primary): 헤더·사이드바·큰 면·주요 버튼. 브랜드 인상을 만든다.
- 10% 포인트(accent): CTA·핵심 강조에만. 면적이 작을수록 효과가 크다.
- 보조색(secondary)은 비율 밖에서 primary의 명도를 바꾼 톤으로 호버·배지·차트 보조 계열에 쓴다.

## 베이스 2색 + 포인트 1색
- 베이스 2색으로 분위기를 먼저 잡고, 세 번째 포인트 색 하나로 느낌을 바꾼다.
- 포인트 색은 시선이 가야 할 곳(제목·CTA·인물·사진)에만 둔다. 여러 곳에 흩뿌리지 않는다.
- 같은 포인트 색을 두 곳에 쓰면 두 요소가 하나로 묶여 보인다.
- 따뜻한 베이스 사이에 찬 포인트 하나(또는 그 반대)를 두면 대비가 살아난다.

## 3색 배색 → 7색 팔레트
|팔레트|가져오는 곳|
|---|---|
|background|베이스 2색 중 밝은 색|
|primary|베이스 2색 중 다른 색|
|accent|포인트 색 (투톤이면 primary의 보색 계열)|
|secondary|primary의 명도를 바꾼 톤|
|surface|background보다 조금 밝은 색|
|textPrimary·textMuted|배경 대비 계산으로 정한다|

## 채도 제어
- 넓은 면일수록 채도를 낮춘다. 고채도는 10% 포인트에만 쓴다.
- 고채도 색 두 개를 같은 면적으로 나란히 두지 않는다. 한쪽 면적을 줄이거나 채도를 낮춘다.
- 회색은 순수 회색 대신 주조색 쪽으로 살짝 물들인 톤을 쓰면 화면이 통일된다.

## 명도 계층
- 라이트 테마: 바탕(가장 밝음) → surface → 경계선 → 보조 텍스트 → 본문 텍스트(가장 어두움).
- 다크 테마: 순수 검정(#000000) 대신 짙은 회색·남색 바탕을 쓰고, 위로 올라오는 면일수록 밝게 한다.
- 다크 테마의 포인트 색은 라이트 테마보다 채도를 조금 낮춰 눈부심을 줄인다.

## 접근성 (WCAG 2.1)
- 본문 텍스트는 배경 대비 4.5:1 이상, 큰 글자(24px 이상, 굵은 글자는 18.66px 이상)는 3:1 이상.
- 버튼·입력란 테두리 같은 UI 구성 요소는 주변 대비 3:1 이상.
- 색만으로 정보를 전달하지 않는다. 아이콘·텍스트·패턴을 함께 쓴다.
- 명도차가 작은 두 색(예: 핑크와 아이보리)을 겹치면 굵은 서체로 형태를 구분한다.
`;

const UI_DASHBOARD = `# 02. 대시보드 UI 배색

적용 카테고리: dashboard (SaaS·관리 화면)

## 기본 구조
- 바탕(background)은 저채도 중립색, 카드·패널(surface)은 바탕과 명도만 조금 다르게 해 영역을 나눈다.
- 주조색(primary)은 사이드바·상단 바·선택 상태에 쓴다. 넓은 면을 고채도로 칠하지 않는다.
- 포인트(accent)는 화면당 주요 액션 버튼 하나와 핵심 지표 강조에만 쓴다.
- 굵은 경계선 대신 얇은 선이나 면의 명도 차이로 영역을 나눈다.

## 라이트 모드
- 바탕은 #F5F7FA 같은 차가운 밝은 회색, surface는 흰색에 가깝게.
- 본문 텍스트는 순수 검정 대신 짙은 남색·차콜(#0F172A 계열).

## 다크 모드
- 바탕은 #0F172A·#111827 같은 짙은 남색·차콜. 순수 검정은 피한다.
- 위에 올라오는 면(카드·모달·드롭다운)일수록 밝게 해 높이를 표현한다.
- 포인트·상태 색은 라이트 모드보다 명도를 올리고 채도를 낮춰 눈부심을 줄인다.
- 두 모드 모두 텍스트 대비 4.5:1을 확인한다.

## 시맨틱 상태 색
|상태|색 계열|쓰임|
|---|---|---|
|성공|그린|완료·정상·증가 지표|
|경고|앰버·옐로|주의·임박·검토 필요|
|오류|레드|실패·삭제·감소 지표|
|정보|블루|안내·진행 중|
- 상태 색은 브랜드 포인트 색과 겹치지 않게 고른다. 포인트가 레드 계열이면 오류 색과 명도·채도를 다르게 한다.
- 상태는 색만으로 표시하지 않고 아이콘·라벨을 함께 쓴다.
- 배지는 상태 색을 옅게 깐 바탕에 같은 계열의 짙은 글자로 대비를 맞춘다.

## 데이터 시각화 팔레트
- 범주형(계열 구분): 명도·색상이 고르게 떨어진 5~8색. primary를 첫 계열로 두고 나머지는 색상환에서 간격을 벌린다.
- 순차형(크기·밀도): 한 색상의 명도 단계(밝음 → 짙음).
- 발산형(기준 대비 증감): 양 끝 두 색상 + 가운데 중립 회색.
- 강조할 계열 하나만 진하게, 나머지는 회색 톤으로 낮추면 메시지가 분명해진다.
- 빨강·초록만으로 증감을 구분하지 않는다(적록 색각 이상). 파랑·주황 조합이나 기호를 함께 쓴다.
`;

const LANDING_CONVERSION = `# 03. 랜딩페이지 전환 배색

적용 카테고리: landing (제품 소개·이벤트·브랜드 랜딩)

## 히어로 영역
- 첫 화면은 제목·한 줄 설명·CTA 세 요소와 바탕의 명도 대비가 가장 크게 나야 한다.
- 히어로 바탕을 primary로 칠하면 텍스트는 흰색과 짙은 색 중 대비 4.5:1 이상인 쪽을 쓴다.
- 배경 이미지 위 글자는 반투명 어두운 막을 깔거나 글자 영역을 단색 면으로 분리한다.

## CTA 시인성
- 주 CTA는 accent 한 색으로 칠하고, 페이지 안 다른 요소에는 같은 색을 쓰지 않는다. 같은 색이 흩어지면 클릭 유도력이 떨어진다.
- CTA 색은 주변(primary·background)과 색상 대비(보색·반대 온도)와 명도 대비를 함께 준다.
- 보조 CTA는 테두리 버튼이나 텍스트 링크로 한 단계 약하게 둔다.
- 버튼 글자와 버튼 면은 4.5:1 이상, 버튼 면과 주변 바탕은 3:1 이상.

## 섹션 리듬
- 섹션 바탕을 background와 surface(또는 옅은 primary 틴트)로 번갈아 써서 스크롤 구간을 나눈다.
- 신뢰 영역(고객 로고·후기)은 무채색·저채도로 낮춰 CTA보다 튀지 않게 한다.
- 요금제 카드는 추천 플랜 하나만 primary 테두리나 accent 배지로 강조한다.
- 마지막 섹션(최종 CTA)은 히어로와 같은 배색으로 다시 묶는다.

## 업종·무드에서 출발하기
- 브랜드 색이 없으면 06-industry-palettes.md의 업종별 3색에서 출발한다: background = 가장 밝은 색, primary = 나머지 베이스 색, accent = 가장 진하거나 채도 높은 색.
- 무드 키워드가 있으면 07-mood-two-tones.md의 투톤으로 베이스를 잡고, accent는 primary의 보색 계열로 더한다.
`;

const POSTER_TYPOGRAPHY = `# 04. 포스터 고대비 배색과 타이포그래피

적용 카테고리: poster (A4 세로 1:1.414, 인쇄·SNS 홍보물)

## 고대비 배색
- 멀리서도 읽히도록 제목과 바탕의 명도 대비를 가장 크게 둔다.
- 바탕 한 색 + 제목 한 색 + 포인트 한 색으로 끝낸다. 색이 늘면 메시지가 흐려진다.
- 무채색 화면 속 하나뿐인 유채색은 시선을 바로 끈다 (예: 흑백 사진 + 레드 제목).
- 명도가 비슷한 두 색을 겹칠 때는 굵은 서체와 큰 크기로 형태를 구분한다.

## 사진과 함께 쓰기
- 사진을 바탕색과 같은 톤으로 물들이거나(듀오톤), 컬러 영역과 사진 영역을 나눈다.
- 흑백 사진은 대비를 올리거나 망점 처리로 질감을 살린다.
- 반대 온도 색은 작은 조각·가는 글자로만 넣는다.

## 타이포그래피 계층
- 제목·부제·본문 크기 차이를 크게 벌려 계층을 분명히 한다. 제목은 화면 폭을 채울 만큼 키워도 된다.
- 날짜·장소·시간 정보는 한 블록으로 묶어 표처럼 정렬한다.
- 세로 쓰기는 큰 제목에만 쓰고 작은 정보는 가로로 둔다.
- 작은 글자는 순수 검정 대신 짙은 브라운·남색을 쓰면 배색과 어울린다.

## 여백과 균형
- 가장자리 여백을 넉넉히 두고 요소를 정해진 축(가운데·3분할선)에 맞춰 정렬한다.
- 여백이 넓을수록 가는 글자·작은 포인트의 긴장감이 커진다.
- 요소 하나만 일부러 축을 벗어나게 두면 움직임이 생긴다.

## 인쇄
- 화면용 HEX는 인쇄에서 달라질 수 있다. 인쇄물은 별색(팬톤)·CMYK로 다시 맞춰 본다.
- 웹 포스터는 @media print에서 배경색이 빠지지 않도록 print-color-adjust: exact를 쓴다.
- 배색 사례는 05-poster-palettes.md를 참고한다.
`;

const POSTER_PALETTES = `# 05. 포스터 배색 25가지

적용 카테고리: poster (원본: 올드키즈 컬러 키트)
HEX는 화면용 근사값이고, 비율은 처음 적용할 때의 시작값이다. 포인트 색(세 번째 색)은 작은 면적, 시선이 가야 할 곳에만 쓴다.
사례를 인용할 때는 "세트 A 추천 #1"처럼 세트·묶음·번호로 적는다.

## 세트 A (13가지)

### 추천 배색

|#|조합 (색 · HEX · 역할)|비율|핵심 팁|추천 활용|
|---|---|---|---|---|
|1|머스타드 #B0884A 바탕·제목 / 크림 #F8EEE2 큰 실루엣 / 블루 #3B71D9 인물 사진|40/45/15|따뜻한 두 색 사이 하나뿐인 찬색 → 고급스러움. 블루는 작게 시작|영화·북 커버, 클래식 브랜드, 가족·추억 콘텐츠|
|2|레드 #D50838 바탕 / 블랙 #211F1F 제목·날짜 / 화이트 #F7F1F0 무용수|60/15/25|화이트를 움직이는 이미지에 → 무거운 화면에 숨통, 우아함|발레·무용, 패션, 우아한 행사|
|3|웜그레이 #E3E2DD 배경 / 차콜 #3E3D3D 흑백 사진 / 오렌지 #F55207 제목·정보 표|65/20/15|글자·선을 오렌지 한 색으로 묶고, 정보는 표처럼 정리 → 지적인 인상|강연·세미나, 교육, 출판·에디토리얼|
|4|핑크 #F6B9C9 바탕 / 블랙 #020101 글자 / 그린 #259E54 인물 사진|65/20/15|색상환에서 먼 그린을 사진에만 → 위트. 사진이 글자 사이를 넘나들게|전시, 페스티벌, 위트 있는 굿즈|

### 이어서 참고할 배색

|#|조합|비율|핵심 팁|추천 활용|
|---|---|---|---|---|
|5|화이트 #FFFFFF 여백 / 블랙 #080305 손그림·글자 / 오렌지 #FF7534 가운데 색면|60/15/25|선 그림 뒤에 색면 하나. 선이 색면 밖으로 살짝 넘어가게|워크숍·클래스, 동네 모임, 손그림 브랜드|
|6|핑크 #E18695 바탕 / 레드 #D4290C 붓선 / 아이보리 #EAE7D9 제목·날짜|70/20/10|핑크–아이보리 명도차가 작아 굵은 서체 필수|전시 오프닝·파티, 와인 행사, 캐주얼 브랜드|
|7|하늘색 #ABBDD5 바탕 / 블랙 #202122 손글씨·컵 / 브라운 #824D32 소용돌이 선|75/15/10|포인트 색을 주제(커피)와 연결. 선 하나로도 충분|카페·커피, 베이커리, 일상 썸네일|
|8|오프화이트 #F0F2F9 바탕 / 블랙 #17120A 제목·날짜 / 레드 #E23F26 겹친 드로잉|65/20/15|포인트는 글자 위에 겹치는 가는 선으로|공연·콘서트, 투어 포스터, 에디토리얼 표지|

### 사진과 함께 쓰는 배색

|#|조합|비율|핵심 팁|추천 활용|
|---|---|---|---|---|
|9|옐로 #FFD800 바탕 / 블랙 #1B1718 제목·그림자 / 화이트 #FCFCFC 사진 하이라이트|60/20/20|누끼 딴 흑백 인물을 고대비로, 글자 위로 튀어나오게|공연·페스티벌, 스포츠, 여름 홍보물|
|10|머스타드 #B87829 바탕·사진 톤 / 살구 핑크 #ECBEAC 손글씨 / 블루 #305280 작은 조각|70/20/10|사진을 바탕과 같은 톤으로 물들이고 반대 온도 색은 조각으로만 (원본엔 레드 #E24622도 소량)|영화제·시네마, 빈티지 브랜드, 앨범 커버|
|11|화이트 #FFFFFF 여백 / 차콜 #323031 흑백 사진 / 레드 #E6333C 세로 제목|70/20/10|레드를 면이 아닌 가는 글자로. 여백이 넓을수록 긴장감 ↑|연극·공연, 전시, 무게 있는 캠페인|
|12|딥그린 #17423B 바탕 / 라벤더 블루 #8F9FFE 글자 / 블랙 #1B1B1B 흑백 사진|55/25/20|컬러 영역과 사진 영역 분리. 블랙–딥그린 명도가 가까워 자연스럽게 연결|클럽·음악, 패션, 도시적 브랜드|
|13|핑크 #F7BCC2 색면·제목·옷 / 올리브 그린 #515231 사진 숲 / 브라운 #4A3830 크레딧|60/30/10|사진 속 옷·소품 색을 색면에 그대로. 작은 글자는 블랙 대신 짙은 브라운|단편영화, 라이프스타일 브랜드, 피크닉·여름|

## 세트 B (12가지)

### 추천 배색

|#|조합|비율|핵심 팁|추천 활용|
|---|---|---|---|---|
|1|블루 #244C87 배경 / 블랙 #111926 실루엣 / 오렌지 #E53A16 얼굴·몸|60/25/15|오렌지는 이야기 중심에만. 두 곳에 같은 오렌지 → 둘을 하나로 묶음|북 커버, 감성 일러스트, 관계·대화 콘텐츠|
|2|라이트 그레이 #E6E6DE 배경 / 블랙 #111111 흑백 사진·작은 정보 / 레드 #FF0000 큰 제목|50/20/30|무채색 속 유일한 유채색 → 시선 집중, 장난스러운 인상|행사 홍보, 개성 브랜드, 유머 콘텐츠|
|3|웜화이트 #E8E3DF 배경 / 블루 #2E2DB7 중심 이미지 / 오렌지 #E35122 제목·정보|45/35/20|이미지는 한 색, 제목은 반대 온도(보색). 망점·종이 질감으로 깊이|사진 전시, 문화 행사, 짧고 강한 메시지|
|4|올리브 브라운 #83744B 배경 / 코랄 #FF735F 제목·정보 / 딥블루 #282D78 사진·하단 색면|55/25/20|배경 저채도, 글자 밝게. 사진에만 세 번째 색. 작은 코랄 글씨 가독성 확인|공연·전시, 실험적 문화 행사, 에디토리얼|

### 이어서 참고할 배색

|#|조합|비율|핵심 팁|추천 활용|
|---|---|---|---|---|
|5|옐로 카키 #CAC585 배경 / 코랄 레드 #FC644D 사진 / 블랙 #000000 제목·정보|55/30/15|배경·사진은 따뜻하게 잇고 제목만 블랙 대비. 사진 명암은 남기기|라이브 공연, 음악 행사, 빈티지 문화 포스터|
|6|옐로 #FEED01 바탕 / 딥브라운 #4C341A 큰 원 / 시안 블루 #009BCB 강조 글자|55/30/15|바탕·도형 2색 먼저, 3번째 색은 제목 일부에. 배경 구간별 가독성 확인|페스티벌, 커피 행사, 타이포 포스터|

### 사진과 함께 쓰는 배색

|#|조합|비율|핵심 팁|추천 활용|
|---|---|---|---|---|
|7|딥그린 #183C22 배경·사진 암부 / 더스티 핑크 #DCA3B0 제목·사진 명부|70/30|듀오톤: 밝은 부분=핑크, 어두운 부분=딥그린. 사진을 살짝 어둡게|아트 스쿨, 전시, 식물·오브제 포스터|
|8|딥틸 그린 #17423B 배경 / 라벤더 #9996FF 글자 + 흑백 사진|75/25 (컬러 영역)|사진에 색을 입히지 않고 컬러 영역/사진 영역을 분리|클럽·음악, 패션, 도시적 브랜드|
|9|라이트 크림 #F3F5DB 배경 / 블랙 #000000 제목·망점 인물|75/25|흑백 사진 대비 ↑ → 망점 처리. 인물 주변 여백, 제목은 위쪽|무용 공연, 예술 전시, 질감 중심 포스터|
|10|화이트 #FFFFFF 여백 / 블랙 #111111 글자·사진 / 레드 #EF2335 하단 큰 색면|40/30/30|사진을 크게 놓고 아래에 포인트 색면. 날짜·장소는 색면 위에 묶기|아트 페어, 전시 홍보, 시선 끌어야 하는 행사|
|11|화이트 #F2F2F2 배경 / 그레이 #737373 흐린 인물 / 레드 #E50910 제목·정보|60/30/10|사진 윤곽만 남기고 흐리게, 제목은 선명하게 → 긴장감|실험적 패션, 음악·전시, 정체성 비주얼|
|12|화이트 #FFFFFF 여백 / 블랙 #000000 프레임 글자|60/40|가운데 사진 + 가장자리 글자 프레임. 세로 글자는 큰 제목만|밴드 공연, 흑백 사진 홍보물, 간결한 에디토리얼|
`;

const INDUSTRY_PALETTES = `# 06. 업종별 3색 조합 30가지

적용 카테고리: landing·브랜드 (모든 카테고리에서 업종 키워드로 참고, 원본: 올드키즈 컬러 키트)
예시 매장은 가상이다. 사례를 인용할 때는 "업종별 3색 #01 Vanilla + Flamingo + Brown"처럼 번호와 조합으로 적는다.

### 01. 디저트·카페·베이커리

|#|조합 (HEX)|이런 매장에|
|---|---|---|
|01|Vanilla #F3E5AB · Flamingo #FC8EAC · Brown #6B4423|수제 아이스크림·젤라토. 파스텔인데 브라운이 잡아줘서 유치하지 않음|
|02|Off White #FAF9F6 · Pistachio #93C572 · Cherry Red #C41E3A|피스타치오·말차 등 재료 강조 디저트. 레드 포인트로 사진이 삶|
|03|Cream #FFF6D6 · Butter Yellow #F6D77A · Mocha #8B6B5A|베이커리, 브런치 카페 (아침 손님 많은 곳)|
|04|Vanilla Beige #EDE0C8 · Coffee Brown #4B3621 · Apple Red #C8322B|로스터리·에스프레소 바|

### 02. 향수·뷰티·웰니스

|#|조합 (HEX)|이런 매장에|
|---|---|---|
|05|Alabaster #EDEADE · Olive #6F6F2E · Plum Wine #5C2A3B|니치 향수, 소이 캔들|
|06|Greige #B8B0A6 · Lilac #C8A2C8 · Deep Navy #1B2A49|룸 스프레이, 디퓨저, 침실용 제품|
|07|Sand #DCCBAA · Peach #F5C0A0 · Forest Green #2E5E3E|자연 성분 스킨케어, 클린 뷰티|
|08|Ivory #F5F0E1 · Rose Dust #D4A5A5 · Charcoal #36454F|색조 소량 라인, 뷰티 살롱|
|09|Soft Beige #E8DCC8 · Light Blue #B7CFE0 · Cool Brown #6E5B4E|필라테스·요가 스튜디오|
|10|Off White #F6F3EC · Eucalyptus #8FA98F · Clay #B9856B|명상·스트레칭·웰니스 클래스|

### 03. 패션·헤어·네일

|#|조합 (HEX)|이런 매장에|
|---|---|---|
|11|Ivory #F5F0E1 · Camel #C19A6B · Burgundy #6E1E2B|가죽 잡화, 니트·코트 편집샵 (가을·겨울)|
|12|Apricot #F2B27A · Dress Blues #2B3A67 · Chocolate #3F2A1D|캐주얼·유니섹스, 스트리트 편집샵|
|13|Milky Pink #F2D8D5 · Black #1A1A1A · Gold #C9A961|네일샵·속눈썹 살롱 (예약제)|
|14|White #FFFFFF · Lavender #B4A7D6 · Slate #5B6770|헤어살롱, 두피 케어|

### 04. 플라워·리빙·소품

|#|조합 (HEX)|이런 매장에|
|---|---|---|
|15|Ivory #F7F3EA · Dusty Rose #C9A0A0 · Sage #A3B18A|웨딩 부케, 꽃 정기구독, 플라워 클래스|
|16|Buttercream #FBEFC8 · Coral #F0876E · Deep Green #1F4D3A|생화 플라워샵, 파티·이벤트 장식|
|17|Oatmeal #E3D9C6 · Sage Green #9CAF88 · Terracotta #C8643C|도자기 공방 겸 소품샵, 리빙 편집샵|
|18|Tan #D2B48C · Rust Red #B7410E · Flame Orange #E25822|캔들·인센스·빈티지 소품, 가을 팝업|

### 05. 팝업·다이닝·바

|#|조합 (HEX)|이런 매장에|
|---|---|---|
|19|Popcorn #FDF2C4 · Cerulean Blue #2A52BE · Chocolate #3F2A1D|브랜드 팝업, 콜라보 이벤트|
|20|Bright White #FFFFFF · Dark Green #0B3D2E · Strong Red #B22222|연말 팝업, 홀리데이 마켓|
|21|Linen #EDE6D6 · Parsley Green #4A6741 · Tomato Red #C0392B|파스타·피자, 지중해식 다이닝|
|22|Black #141414 · Wine #722F37 · Brass #B5A642|내추럴 와인바, 위스키 바|

### 06. 주얼리·서점·키즈·펫

|#|조합 (HEX)|이런 매장에|
|---|---|---|
|23|Champagne #F3E1C4 · Silver #BFC1C2 · Emerald #14532D|실버·골드 주얼리, 수제 액세서리|
|24|Paper #F8F5EE · Ink Blue #1F3A5F · Mustard #D4A017|독립서점, 문구·다이어리 굿즈|
|25|Sky Blue #8CC7E8 · Lemon #F7E36B · Coral Red #E8604C|키즈 편집샵, 장난감·교구|
|26|Cream #FAF3E0 · Honey #E3B04B · Cocoa #6B4A3A|수제 간식, 사료, 펫 용품|

### 07. 스테이·공방·사진관·클리닉

|#|조합 (HEX)|이런 매장에|
|---|---|---|
|27|Off White #F6F4EF · Stone #A8A29E · Deep Olive #4B5320|독채 스테이, 부티크 호텔, 에어비앤비|
|28|Oat #EFE8DA · Clay Pink #D8A48F · Wood #8C6A4F|도자기·베이킹·가죽 원데이클래스|
|29|Warm White #F5F1EA · Charcoal #2B2B2B · Caramel #B9773A|셀프 사진관, 프로필 스튜디오|
|30|White #FFFFFF · Pale Mint #CFE8E1 · Navy #1F3B5B|피부과·치과·한의원 (젊은 층 타깃)|
`;

const MOOD_TWO_TONES = `# 07. 무드별 투톤 100개와 기본 색 42개

적용 카테고리: landing · dashboard · poster · mobile (무드 키워드로 참고, 원본: 올드키즈 컬러 키트)
색부터 고르지 말고 무드부터 고른다. 무드 20개 × 투톤 5개(①~⑤). 투톤은 베이스 2색이므로 포인트 색은 primary의 보색 계열로 더한다.
사례를 인용할 때는 "빈티지 ④ Butter + Red"처럼 무드·번호·조합으로 적는다.

### 기본 팔레트 (Vol.2에서 쓰인 색 HEX)

|색|HEX|색|HEX|색|HEX|
|---|---|---|---|---|---|
|Black|#1C1C1C|Charcoal|#3A3A3A|Grey|#8E8E8C|
|Light Grey|#C9C9C6|Silver|#BFC1C2|White|#F5F4F0|
|Ivory|#F4EFE3|Cream|#F3EAD3|Oatmeal|#E3D9C6|
|Beige|#D9C9AB|Greige|#B8B0A6|Champagne|#E9D8B4|
|Butter|#F3E3A3|Yellow|#F4C51A|Mustard|#C9A022|
|Gold|#B8964B|Camel|#B8895A|Cognac|#9A5B2E|
|Brown|#4B2F22|Rust|#9C4521|Orange|#E77B2F|
|Coral|#EE7B66|Peach|#F3C0A2|Red|#C8302B|
|Burgundy|#6B1F2E|Baby Pink|#F1C7D0|Hot Pink|#E0457C|
|Lavender|#C5B8DC|Sky Blue|#A9C9E4|Slate Blue|#5E7391|
|Cobalt Blue|#2449A7|Indigo|#2D3A6F|Navy|#1D2A47|
|Teal|#1E5E62|Mint|#C3E2D3|Sage|#A9B79C|
|Lime|#C6D63A|Kelly Green|#2E8B4F|Emerald|#14532D|
|Forest Green|#2F4A3A|Olive|#6B6C3A|Khaki|#9C9468|

### 무드별 투톤 조합

#### 01. 스트릿 STREET

|무드|①|②|③|④|⑤|
|---|---|---|---|---|---|
|01 힙한|Black + Yellow|Charcoal + Lime|Black + Cobalt Blue|Grey + Orange|Black + Red|
|02 Y2K|Baby Pink + Silver|Hot Pink + Lime|Sky Blue + Lavender|Black + Hot Pink|Silver + Sky Blue|
|03 키치한|Yellow + Baby Pink|Baby Pink + Red|Hot Pink + Orange|Sky Blue + Red|Kelly Green + Hot Pink|
|04 팝한|Cobalt Blue + Yellow|Red + Yellow|Sky Blue + Orange|Cobalt Blue + Red|Orange + Kelly Green|

#### 02. 시크 CHIC

|무드|①|②|③|④|⑤|
|---|---|---|---|---|---|
|05 시크한|Grey + Yellow|Black + Burgundy|Black + Silver|Charcoal + Slate Blue|Greige + Black|
|06 모노톤|Black + White|Charcoal + Light Grey|Black + Grey|Greige + Charcoal|White + Grey|
|07 미니멀|White + Greige|Ivory + Beige|White + Light Grey|White + Sage|White + Charcoal|
|08 모던|Navy + Light Grey|Charcoal + Teal|White + Cobalt Blue|Greige + Navy|White + Slate Blue|

#### 03. 클래식 CLASSIC

|무드|①|②|③|④|⑤|
|---|---|---|---|---|---|
|09 클래식|Olive + Indigo|Black + Camel|Burgundy + Cream|Forest Green + Gold|Brown + Beige|
|10 올드머니|Forest Green + Camel|Navy + Burgundy|Ivory + Cognac|Charcoal + Camel|Cream + Navy|
|11 프레피|Navy + Kelly Green|Baby Pink + Kelly Green|Navy + Camel|Navy + Butter|Sky Blue + Burgundy|
|12 럭셔리|Black + Gold|Emerald + Ivory|Navy + Gold|Champagne + Black|Burgundy + Champagne|

#### 04. 캐주얼 CASUAL

|무드|①|②|③|④|⑤|
|---|---|---|---|---|---|
|13 꾸안꾸|Olive + White|Khaki + Ivory|Beige + Grey|Beige + Sky Blue|Oatmeal + Navy|
|14 밀리터리|Olive + Black|Khaki + Charcoal|Olive + Beige|Khaki + Brown|Olive + Orange|
|15 캠핑 감성|Olive + Yellow|Brown + Orange|Forest Green + Mustard|Khaki + Rust|Camel + Olive|
|16 스포티|Navy + Red|White + Kelly Green|White + Red|Navy + Sky Blue|Grey + Cobalt Blue|

#### 05. 감성 MOOD

|무드|①|②|③|④|⑤|
|---|---|---|---|---|---|
|17 빈티지|Olive + Slate Blue|Cream + Black|Burgundy + Mustard|Butter + Red|Teal + Mustard|
|18 레트로|Cream + Orange|Brown + Mint|Brown + Mustard|Teal + Coral|Butter + Rust|
|19 유니크한|Olive + Burgundy|Lavender + Orange|Forest Green + Baby Pink|Brown + Sky Blue|Sage + Burgundy|
|20 러블리|White + Baby Pink|Baby Pink + Butter|Lavender + Baby Pink|Ivory + Peach|Baby Pink + Navy|
`;

const DESIGN_REFERENCES = `# 08. 디자인 레퍼런스 사이트

적용 카테고리: landing · dashboard · poster · mobile (카테고리별 추천은 아래 절)

검색 전에 정할 것: 작업 분야(포스터 / 카페 브랜딩 / 스킨케어 패키지) · 원하는 분위기(차분한 / 빈티지한 / 경쾌한) · 보고 싶은 요소(배색 / 서체 / 레이아웃 / 사진 연출)
목적별 흐름: 분위기 찾기(SAVEE·Cosmos) → 색감 구체화(Designspiration) → 작업으로 발전(Behance로 전개, It's Nice That으로 아이디어·배경)
검색어 구체화: 분야 + 대상 + 표현을 영어로 함께 넣는다. branding → coffee brand identity / packaging → skincare packaging typography / poster → vintage bakery poster hand drawn

## landing
- Land-book https://land-book.com/ — 랜딩페이지·웹사이트 갤러리. 히어로·CTA·섹션 구성을 비교한다. 검색어: saas landing page / cafe website
- Godly https://godly.design/ — 완성도 높은 웹사이트 큐레이션. 타이포·인터랙션 표현을 본다. 검색어: portfolio website / agency website
- Refero https://refero.design/ — 실서비스 화면 레퍼런스. 가입·요금제 흐름을 본다. 검색어: pricing page / sign up

## dashboard
- Refero https://refero.design/ — 실서비스 웹 앱 화면(테이블·차트·설정). 검색어: analytics dashboard / settings page
- Mobbin https://mobbin.com/ — 실서비스 화면 라이브러리(웹). 검색어: dashboard / data table

## poster
|사이트|언제 쓰나|사용법|검색어|
|---|---|---|---|
|SAVEE https://savee.com/|디자이너가 큐레이션한 이미지로 분위기 잡기|탐색 → 레퍼런스 선택 → 보드 저장. 배색·서체·여백 중 좋은 점을 한 줄 메모|cafe branding / editorial design / typography|
|Cosmos https://www.cosmos.so/|좋아하는 이미지에서 비슷한 무드 넓히기|키워드·색상 검색 → 유사 이미지 탐색 → 컬렉션 저장. 다른 분야라도 같은 색감·질감을 모은다|still life / cafe interior / graphic poster|
|Designspiration https://www.designspiration.com/|브랜드 컬러가 정해진 작업|색상 선택 → 결과 비교 → 포스터·패키지 등으로 확장|packaging / poster / brand identity + 색상|
|It's Nice That https://www.itsnicethat.com/|작품 뒤의 생각·제작 배경 읽기|관심 분야 → 기사의 이미지와 설명을 함께 읽고 출발점·표현 방식을 메모|branding / typography / illustration|

## mobile
- Mobbin https://mobbin.com/discover/apps/ios/latest — iOS 앱 화면·흐름 라이브러리. 검색어: onboarding / checkout / settings
- Refero https://refero.design/ — 모바일 앱 화면 레퍼런스. 검색어: mobile app home / mobile onboarding

## 브랜딩·패키지 (공통)
- Behance https://www.behance.net/ — 완성 프로젝트의 전체 흐름. 로고·서체·색상·적용 이미지 순서를 본다. 검색어: coffee brand identity / skincare packaging
- The Brand Identity https://the-brandidentity.com/ — 브랜드 아이덴티티 사례 큐레이션
- BP&O https://bpando.org/ — 브랜딩·패키징 사례와 비평
- The Dieline https://thedieline.com/ — 패키지 디자인 사례
- Inspiration Grid https://theinspirationgrid.com/ — 브랜딩·패키지·그래픽·타이포 사례를 넓게 둘러볼 때
- Pentagram https://www.pentagram.com/ — 한 브랜드의 로고·서체·색상이 매체별로 확장되는 방식을 볼 때
- Designboom https://www.designboom.com/ — 건축·제품·설치 작업까지 시야를 넓혀 새 표현을 찾을 때

## 레퍼런스 → 내 작업 연결 메모
|기록할 내용|예시|
|---|---|
|좋았던 점|큰 제목과 넓은 여백의 대비가 좋다|
|내 작업에 적용할 요소|제목 크기와 이미지 비율을 참고한다|
|다르게 풀어볼 부분|색상과 그림은 작업 목적에 맞춰 새로 정한다|
`;

/** 시딩 순서이자 연관도 점수가 같을 때의 정렬 순서다 (파일명 순) */
export const DEFAULT_WIKI_DOCS: readonly WikiDoc[] = [
  { fileName: '01-color-rules.md', content: COLOR_RULES },
  { fileName: '02-ui-dashboard.md', content: UI_DASHBOARD },
  { fileName: '03-landing-conversion.md', content: LANDING_CONVERSION },
  { fileName: '04-poster-typography.md', content: POSTER_TYPOGRAPHY },
  { fileName: '05-poster-palettes.md', content: POSTER_PALETTES },
  { fileName: '06-industry-palettes.md', content: INDUSTRY_PALETTES },
  { fileName: '07-mood-two-tones.md', content: MOOD_TWO_TONES },
  { fileName: '08-design-references.md', content: DESIGN_REFERENCES },
];
