// AI가 만든 프로젝트 파일의 허용 경로와 검증 (docs/architecture/api.md "프로젝트 생성 요청·처리", #31).
// AI 출력은 신뢰하지 않는 입력이다. 경로·import가 허용 범위 안일 때만 ZIP에 넣는다.
// 일부 파일만 버리면 남은 파일이 버린 파일을 import해 깨진 프로젝트가 되므로, 위반이 있으면 응답 전체를 거부한다.
// 단, 정적 템플릿과 겹치는 경로(색 토큰·진입 스크립트·설정 파일)는 그 파일만 버리고 정적 파일을 쓴다.
import type {
  GeneratedFile,
  ProjectScaffoldSpec,
  TargetFramework,
  TargetStyling,
} from '@/types/palettekit';
import { parseRelativePath } from './pathGuard';
import { appFilePath, appStylePath, SCAFFOLD_ROOT_FILES, SCAFFOLD_ROOTS } from './templates';

/** AI가 만드는 컴포넌트 수 상한 */
export const AI_MAX_COMPONENTS = 3;
/** 컴포넌트를 두는 폴더 */
export const AI_COMPONENT_DIR = 'src/components';

const SRC_ROOT = 'src';
const PATH_SEPARATOR = '/';

const COMPONENT_EXTENSIONS: Record<TargetFramework, string> = {
  react: 'tsx',
  vue: 'vue',
  vanilla: 'ts',
};

// React·Vue 컴포넌트는 PascalCase, Vanilla 모듈은 camelCase 파일 이름
const COMPONENT_NAME: Record<TargetFramework, RegExp> = {
  react: /^[A-Z][A-Za-z0-9]*$/,
  vue: /^[A-Z][A-Za-z0-9]*$/,
  vanilla: /^[a-z][A-Za-z0-9]*$/,
};

/** 코드 파일이 import할 수 있는 패키지 (프레임워크 자체만) */
const FRAMEWORK_PACKAGES: Record<TargetFramework, readonly string[]> = {
  react: ['react'],
  vue: ['vue'],
  vanilla: [],
};

/** 상대 import를 풀 때 붙여 볼 확장자 (확장자를 생략한 import) */
const CODE_EXTENSIONS = ['', '.ts', '.tsx', '.vue'];
const STYLE_EXTENSIONS = ['', '.scss', '.css'];
const SASS_BUILTIN_PREFIX = 'sass:';

/** AI가 만들 수 있는 파일 계획. 프롬프트와 검증이 함께 쓴다. */
export interface AiFilePlan {
  appPath: string;
  /** 기본 화면 스타일. Tailwind는 없다(null) */
  stylePath: string | null;
  componentDir: string;
  componentExtension: string;
  /** 확장자를 뺀 컴포넌트 파일 이름 규칙 */
  componentName: RegExp;
  frameworkPackages: readonly string[];
}

export function aiFilePlan(spec: Pick<ProjectScaffoldSpec, 'framework' | 'styling'>): AiFilePlan {
  return {
    appPath: appFilePath(spec.framework),
    stylePath: appStyleFor(spec.styling),
    componentDir: AI_COMPONENT_DIR,
    componentExtension: COMPONENT_EXTENSIONS[spec.framework],
    componentName: COMPONENT_NAME[spec.framework],
    frameworkPackages: FRAMEWORK_PACKAGES[spec.framework],
  };
}

function appStyleFor(styling: TargetStyling): string | null {
  return styling === 'tailwind' ? null : appStylePath(styling);
}

/** 거부 사유. 화면에는 한 가지 안내로 보이고, 테스트·디버깅에서 구분한다. */
export type AiFileRejection = 'path' | 'duplicate' | 'too-many-components' | 'import';

export type AiFileReview =
  | {
      ok: true;
      /** ZIP에 넣을 AI 파일 (정적 파일과 같은 경로면 대신한다) */
      files: GeneratedFile[];
      /** 정적 템플릿과 겹쳐 버린 경로 */
      ignored: string[];
    }
  | { ok: false; reason: AiFileRejection; path: string };

type PathKind = 'app' | 'style' | 'component' | 'static' | 'invalid';

function classifyPath(path: string, plan: AiFilePlan, staticPaths: ReadonlySet<string>): PathKind {
  if (parseRelativePath(path, SCAFFOLD_ROOTS, SCAFFOLD_ROOT_FILES) === null) return 'invalid';
  if (path === plan.appPath) return 'app';
  if (path === plan.stylePath) return 'style';
  if (staticPaths.has(path)) return 'static';
  return isComponentPath(path, plan) ? 'component' : 'invalid';
}

function isComponentPath(path: string, plan: AiFilePlan): boolean {
  const prefix = `${plan.componentDir}${PATH_SEPARATOR}`;
  if (!path.startsWith(prefix)) return false;
  const fileName = path.slice(prefix.length);
  const suffix = `.${plan.componentExtension}`;
  if (!fileName.endsWith(suffix)) return false;
  return plan.componentName.test(fileName.slice(0, -suffix.length));
}

/**
 * AI 파일을 검증한다. 정적 템플릿과 겹치는 경로는 버리고(ignored), 그 밖의 위반이 하나라도 있으면
 * 응답 전체를 거부한다. 통과한 파일의 상대 import는 결과 프로젝트 안에 있는 파일을 가리켜야 한다.
 */
export function reviewAiFiles(
  spec: Pick<ProjectScaffoldSpec, 'framework' | 'styling'>,
  staticFiles: readonly GeneratedFile[],
  aiFiles: readonly GeneratedFile[],
): AiFileReview {
  const plan = aiFilePlan(spec);
  const staticPaths = new Set(staticFiles.map((file) => file.path));
  const kept: GeneratedFile[] = [];
  const ignored: string[] = [];
  const seen = new Set<string>();
  let components = 0;

  for (const file of aiFiles) {
    if (seen.has(file.path)) return { ok: false, reason: 'duplicate', path: file.path };
    seen.add(file.path);
    const kind = classifyPath(file.path, plan, staticPaths);
    if (kind === 'invalid') return { ok: false, reason: 'path', path: file.path };
    if (kind === 'static') {
      ignored.push(file.path);
      continue;
    }
    if (kind === 'component') components += 1;
    if (components > AI_MAX_COMPONENTS) {
      return { ok: false, reason: 'too-many-components', path: file.path };
    }
    kept.push({ path: file.path, content: file.content });
  }

  const projectPaths = new Set([...staticPaths, ...kept.map((file) => file.path)]);
  const badImport = kept.find((file) => !importsAllowed(file, plan, projectPaths));
  if (badImport) return { ok: false, reason: 'import', path: badImport.path };
  return { ok: true, files: kept, ignored };
}

/** 정적 파일에 AI 파일을 더한다. 같은 경로는 AI 파일이 대신한다(기본 App·기본 화면 스타일). */
export function mergeProjectFiles(
  staticFiles: readonly GeneratedFile[],
  aiFiles: readonly GeneratedFile[],
): GeneratedFile[] {
  const byPath = new Map(aiFiles.map((file) => [file.path, file]));
  const merged = staticFiles.map((file) => byPath.get(file.path) ?? file);
  const staticPaths = new Set(staticFiles.map((file) => file.path));
  return [...merged, ...aiFiles.filter((file) => !staticPaths.has(file.path))];
}

// ---------- import 검사 ----------

// `import x from 'y'`, `import 'y'`, `import type { X } from 'y'`, `export { x } from 'y'`.
// 앞에 @가 붙은 것(스타일의 @import)은 제외한다
const STATIC_IMPORT = /(?<![@\w])(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"]([^'"\n]+)['"]/g;
// 동적 import()·require()는 경로를 정적으로 확인할 수 없어 거부한다
const DYNAMIC_LOAD = /\bimport\s*\(|\brequire\s*\(/;
// SCSS·CSS의 @use·@forward·@import
const STYLE_IMPORT = /@(?:use|forward|import)\s+(?:url\(\s*)?['"]([^'"\n]+)['"]/g;
// 스타일 안의 외부 주소 (폰트·이미지 CDN)
const EXTERNAL_URL = /url\(\s*['"]?\s*(?:https?:)?\/\//i;

function isStyleFile(path: string): boolean {
  return path.endsWith('.scss') || path.endsWith('.css');
}

function importsAllowed(file: GeneratedFile, plan: AiFilePlan, projectPaths: ReadonlySet<string>) {
  if (isStyleFile(file.path)) return styleImportsAllowed(file, projectPaths);
  if (DYNAMIC_LOAD.test(file.content)) return false;
  // Vue SFC의 <style> 블록도 같은 파일 안에 있으므로 함께 검사한다
  if (file.path.endsWith('.vue') && !styleImportsAllowed(file, projectPaths)) return false;
  return specifiers(file.content, STATIC_IMPORT).every((spec) =>
    isRelative(spec)
      ? resolves(file.path, spec, CODE_EXTENSIONS, projectPaths)
      : plan.frameworkPackages.includes(spec),
  );
}

function styleImportsAllowed(file: GeneratedFile, projectPaths: ReadonlySet<string>): boolean {
  if (EXTERNAL_URL.test(file.content)) return false;
  // SCSS의 `@use 'theme'`처럼 ./ 없는 이름도 파일 기준 상대 경로다
  return specifiers(file.content, STYLE_IMPORT).every(
    (spec) =>
      spec.startsWith(SASS_BUILTIN_PREFIX) ||
      resolves(file.path, spec, STYLE_EXTENSIONS, projectPaths, true),
  );
}

function specifiers(content: string, pattern: RegExp): string[] {
  return [...content.matchAll(pattern)].flatMap((match) => (match[1] ? [match[1]] : []));
}

function isRelative(spec: string): boolean {
  return spec.startsWith('./') || spec.startsWith('../');
}

/** 상대 import가 src/ 안을 벗어나지 않고, 결과 프로젝트에 있는 파일을 가리키는지 */
function resolves(
  fromPath: string,
  spec: string,
  extensions: readonly string[],
  projectPaths: ReadonlySet<string>,
  sassPartials = false,
): boolean {
  const target = resolveRelative(fromPath, spec);
  if (target === null) return false;
  const candidates = extensions.map((ext) => `${target}${ext}`);
  if (sassPartials) candidates.push(...extensions.map((ext) => partialOf(`${target}${ext}`)));
  return candidates.some((path) => projectPaths.has(path));
}

/** `_name.scss`처럼 SCSS partial 이름으로 바꾼다 */
function partialOf(path: string): string {
  const index = path.lastIndexOf(PATH_SEPARATOR);
  return `${path.slice(0, index + 1)}_${path.slice(index + 1)}`;
}

function resolveRelative(fromPath: string, spec: string): string | null {
  const segments = fromPath.split(PATH_SEPARATOR).slice(0, -1);
  for (const part of spec.split(PATH_SEPARATOR)) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      segments.pop();
      continue;
    }
    segments.push(part);
  }
  return segments[0] === SRC_ROOT && segments.length > 1 ? segments.join(PATH_SEPARATOR) : null;
}
