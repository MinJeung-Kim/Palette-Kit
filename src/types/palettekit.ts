// PaletteKit 도메인 타입 (docs/architecture/data.md)

/** `#RRGGBB` 형식 색. 대문자로 정규화해 쓴다. 만들 때는 `toHexColor`로 검증한다. */
export type HexColor = `#${string}`;

/** 프리뷰·생성 대상 디자인 카테고리 */
export type DesignCategory = 'landing' | 'dashboard' | 'poster' | 'mobile';

/** 기준색 HSL의 색상(H)을 회전해 팔레트를 만드는 조화 규칙 */
export type HarmonyRule = 'complementary' | 'analogous' | 'triadic';

/** 프리뷰 화면 폭: 모바일 375px / 태블릿 768px / 데스크톱 전체 폭 */
export type PreviewDevice = 'mobile' | 'tablet' | 'desktop';

/** Code Exporter 출력 형식. Tailwind는 v4(`@theme`)가 기본이고 v3 config는 선택이다. */
export type StyleFormat = 'css' | 'scss' | 'tailwind' | 'tailwind-v3';

/**
 * 팔레트 색 7개. 60-30-10 매핑: background(+surface) 60 / primary 30 / accent 10,
 * secondary는 비율 밖 보조 톤, 텍스트 색은 배경 대비 4.5:1 이상으로 보정한 값이다.
 */
export interface ColorPalette {
  background: HexColor;
  surface: HexColor;
  primary: HexColor;
  secondary: HexColor;
  accent: HexColor;
  textPrimary: HexColor;
  textMuted: HexColor;
}

/** `wiki/` 폴더의 Markdown 문서 하나. 컨텍스트 조립용 메모리 객체이며 저장하지 않는다. */
export interface WikiDoc {
  /** `wiki/` 안의 파일명 (예: `01-color-rules.md`) */
  fileName: string;
  content: string;
}

/** BYOK AI 공급사 */
export type AIProvider = 'anthropic' | 'openai' | 'gemini';

/** 프로젝트 생성 대상 프레임워크 */
export type TargetFramework = 'react' | 'vue' | 'vanilla';

/** 프로젝트 생성 대상 스타일링 */
export type TargetStyling = 'scss' | 'tailwind' | 'css';

/** 프로젝트 생성 요청 스펙. 모든 값은 열거형만 허용한다. */
export interface ProjectScaffoldSpec {
  category: DesignCategory;
  framework: TargetFramework;
  styling: TargetStyling;
}

/** 생성할 파일 하나. path는 프로젝트 루트 기준 `/` 구분 상대 경로다. */
export interface GeneratedFile {
  path: string;
  content: string;
  /** setup.sh처럼 실행 권한이 필요한 파일 (ZIP에서만 쓴다) */
  executable?: boolean;
}
