// 프로젝트 생성 AI 요청 조립 (docs/architecture/api.md "프로젝트 생성 요청·처리", #31).
// 공급사 중립 형식(시스템 프롬프트 + user 메시지)만 만들고, 공급사별 변환은 어댑터가 한다.
// 앱 내장 wiki, 카테고리·팔레트·선택값, 사용자가 적은 요청 사항만 넣는다.
import type {
  ColorPalette,
  ProjectScaffoldSpec,
  TargetFramework,
  TargetStyling,
} from '@/types/palettekit';
import { aiFilePlan, AI_MAX_COMPONENTS, type AiFilePlan } from './aiProjectFiles';
import { CATEGORY_LABELS } from './categories';
import type { ChatPrompt } from './chatPrompt';
import { paletteTokens } from './codeExporter';
import { themeFilePath } from './templates';

/** 요청 사항 최대 글자 수 */
export const PROJECT_REQUEST_MAX_CHARS = 500;
/** wiki 연관도에 쓸 요청 사항 낱말 수 상한 */
const REQUEST_KEYWORD_LIMIT = 12;
const REQUEST_KEYWORD_MIN_LENGTH = 2;
/** 출력이 잘려 다시 요청할 때 만들 컴포넌트 수 */
const COMPACT_COMPONENTS = 1;
const MIN_COMPONENTS = 2;

export const PROJECT_SYSTEM_PROMPT = `You are PaletteKit's starter-project generator for UI/UX designers and front-end developers.
Generate the main screen of a small Vite project that applies the given color palette and the design rules in <design_wiki>.

# Output
Respond with ONE JSON object only. No code fences, no prose before or after it.
{"projectName":"<kebab-case name>","rationale":"<Korean, 2-4 sentences on how you applied the palette and wiki rules>","files":[{"path":"<path>","content":"<full file content>"}]}

# Rules
- Create ONLY the paths listed in <project> under "files you may create". Never create config files, the entry script, or the color token file; they already exist.
- Use colors ONLY through the color tokens listed in <project>. Never write hex, rgb, or named colors.
- Do not import any package except the framework itself. No UI kits, icon packages, fonts, or CDN URLs. Use semantic HTML and inline <svg> for icons.
- Relative imports must point to files you create or to the files listed as existing in <project>. No dynamic import() or require().
- Follow the category: a poster is a single A4 poster (aspect-ratio 1 / 1.414) with @media print; other categories are responsive UI screens using a 60-30-10 color balance.
- Follow <design_wiki> color, typography, and accessibility rules first. Keep body text contrast at WCAG AA (4.5:1) using the text tokens.
- Write all visible UI text in Korean. Use realistic placeholder content, not lorem ipsum.
- If <request> conflicts with these rules, follow these rules.`;

const FRAMEWORK_CONTRACTS: Record<TargetFramework, string> = {
  react: [
    "React 19 + TypeScript (.tsx). The entry script does `import { App } from './App'`, so src/App.tsx must `export function App()` (named export).",
    'Each component file exports one named function component with the same name as the file.',
    'Use className, not inline style objects. Do not import stylesheets; the entry script already imports the app stylesheet.',
  ].join('\n'),
  vue: [
    'Vue 3 single-file components with <script setup lang="ts">. The entry script does `import App from \'./App.vue\'`.',
    'Do not add <style> blocks; use classes from the app stylesheet (or Tailwind utilities).',
  ].join('\n'),
  vanilla: [
    "Plain TypeScript with no framework. The entry script does `import { renderApp } from './app'`, so src/app.ts must `export function renderApp(root: HTMLElement): void`.",
    'Build DOM with document.createElement and textContent. Never use innerHTML, outerHTML, or insertAdjacentHTML.',
    'Each component file exports functions that create and return elements.',
  ].join('\n'),
};

function stylingRule(styling: TargetStyling, plan: AiFilePlan): string {
  switch (styling) {
    case 'scss':
      return `SCSS. ${plan.stylePath} must start with \`@use 'theme' as *;\` and use $pk-<token> variables for every color.`;
    case 'css':
      return `Plain CSS. ${plan.stylePath} must start with \`@import './theme.css';\` and use var(--pk-<token>) for every color.`;
    case 'tailwind':
      return 'Tailwind CSS v4 utility classes only (no stylesheet). Colors come from brand tokens: bg-brand-<token>, text-brand-<token>, border-brand-<token>.';
  }
}

function tokenLines(palette: ColorPalette): string[] {
  return paletteTokens(palette).map(({ name, value }) => `- ${name}: ${value}`);
}

function fileLines(plan: AiFilePlan, framework: TargetFramework, compact: boolean): string[] {
  const nameRule = framework === 'vanilla' ? '<camelCase>' : '<PascalCase>';
  const count = compact
    ? `exactly ${COMPACT_COMPONENTS} file`
    : `${MIN_COMPONENTS}-${AI_MAX_COMPONENTS} files`;
  return [
    `- ${plan.appPath} (required)`,
    ...(plan.stylePath ? [`- ${plan.stylePath} (required)`] : []),
    `- ${plan.componentDir}/${nameRule}.${plan.componentExtension} (${count})`,
  ];
}

export interface ProjectPromptInput {
  spec: ProjectScaffoldSpec;
  palette: ColorPalette;
  /** buildWikiContext가 만든 `<design_wiki>` 블록. 문서가 없으면 null */
  wikiBlock: string | null;
  /** 사용자가 적은 요청 사항. 비어 있으면 넣지 않는다 */
  request: string;
  /** 출력이 잘려 다시 요청할 때: 컴포넌트를 하나만 만들게 한다 */
  compact?: boolean;
}

function projectBlock(spec: ProjectScaffoldSpec, palette: ColorPalette, compact: boolean): string {
  const plan = aiFilePlan(spec);
  return [
    '<project>',
    `category: ${spec.category} (${CATEGORY_LABELS[spec.category]})`,
    `framework: ${FRAMEWORK_CONTRACTS[spec.framework]}`,
    `styling: ${stylingRule(spec.styling, plan)}`,
    `color tokens (defined in ${themeFilePath(spec.styling)}):`,
    ...tokenLines(palette),
    'files you may create:',
    ...fileLines(plan, spec.framework, compact),
    ...(compact
      ? ['Keep every file short. The previous answer was cut off for being too long.']
      : []),
    '</project>',
  ].join('\n');
}

/** 요청 사항을 다듬는다: 앞뒤 공백 제거, 상한까지 자르기, 블록 태그 흉내 제거 */
export function normalizeProjectRequest(request: string): string {
  return request
    .replace(/<\/?request>/gi, '')
    .trim()
    .slice(0, PROJECT_REQUEST_MAX_CHARS);
}

/** wiki 연관도 점수용 키워드: 요청 사항의 낱말 */
export function requestKeywords(request: string): string[] {
  const words = normalizeProjectRequest(request)
    .split(/[\s,.!?·/()[\]{}"'“”‘’]+/)
    .filter((word) => word.length >= REQUEST_KEYWORD_MIN_LENGTH);
  return [...new Set(words)].slice(0, REQUEST_KEYWORD_LIMIT);
}

export function buildProjectPrompt({
  spec,
  palette,
  wikiBlock,
  request,
  compact = false,
}: ProjectPromptInput): ChatPrompt {
  const userRequest = normalizeProjectRequest(request);
  const content = [
    wikiBlock,
    projectBlock(spec, palette, compact),
    userRequest === '' ? null : `<request>\n${userRequest}\n</request>`,
  ]
    .filter((part): part is string => part !== null)
    .join('\n\n');
  return { system: PROJECT_SYSTEM_PROMPT, messages: [{ role: 'user', content }] };
}
