// 작업 공간 파일로 실행 문서를 만든다 (#39, ADR 0010).
// 실행용 페이지(src/runner)가 opaque origin 안에서 부른다. 앱 출처에서는 사용자 HTML을 DOM으로
// 만들지 않는다 (DOMParser는 Trusted Types 대상이고, 앱 CSP는 정책을 허용하지 않는다).
// 실행용 페이지 번들에 들어가므로 다른 모듈을 import하지 않는 자기 완결 순수 모듈로 둔다.

export type RunFileKind = 'text' | 'image';

export interface RunFile {
  path: string;
  kind: RunFileKind;
  /** 텍스트, 또는 이미지 data URL */
  content: string;
}

export type RunIssueKind = 'missing' | 'external' | 'bare-import' | 'cycle';

/** 실행 문서를 만들며 찾은 문제. 앱이 콘솔 경고로 보여 준다 */
export interface RunIssue {
  kind: RunIssueKind;
  /** 문서에 적힌 참조 그대로 */
  ref: string;
  /** 참조가 적힌 파일 경로 */
  from: string;
}

export interface RunStyle {
  /** 연결한 스타일시트 경로 */
  path: string;
  /** @import·url()을 풀어 넣은 CSS */
  css: string;
}

export interface RunDocument {
  /** 안쪽 iframe srcdoc에 넣을 HTML */
  html: string;
  /** 스타일 내용을 비운 HTML. 이전 실행과 같으면 문서를 다시 실행하지 않고 스타일만 바꾼다 */
  skeleton: string;
  styles: RunStyle[];
  /** 빌드가 필요해 적용하지 않은 파일 */
  needsBuild: string[];
  issues: RunIssue[];
}

/** <style>에 붙여 스타일만 바꿀 때 찾는 속성 */
export const RUN_STYLE_ATTRIBUTE = 'data-pk-style';

const PATH_SEPARATOR = '/';
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const NEEDS_BUILD_EXTENSIONS = /\.(scss|sass|less|ts|tsx|jsx|mts|cts)$/i;
const TAILWIND_SOURCE = /@import\s+["']tailwindcss["']|@theme\b|@tailwind\b/;
const CSS_IMPORT = /@import\s+(?:url\(\s*)?(["']?)([^"')\s;]+)\1\s*\)?\s*([^;]*);/g;
const CSS_URL = /url\(\s*(["']?)([^"')]+)\1\s*\)/g;
const MODULE_SPECIFIER =
  /(\bimport\s*(?:[\w$*{}\s,]+?\s*from\s*)?|\bexport\s*[\w$*{}\s,]*?\s*from\s*|\bimport\s*\(\s*)(["'])([^"'\n]+)\2/g;
// 인라인으로 넣은 스크립트·스타일 안의 닫는 태그가 문서를 끊지 않게 한다
const SCRIPT_CLOSE = /<\/script/gi;
const STYLE_CLOSE = /<\/style/gi;
const SVG_EXTENSION = /\.svg$/i;
const MEDIA_ATTRIBUTES: readonly (readonly [string, string])[] = [
  ['img', 'src'],
  ['source', 'src'],
  ['video', 'src'],
  ['video', 'poster'],
  ['audio', 'src'],
];
const EMPTY_MODULE = 'data:text/javascript,';

export function isExternalRef(ref: string): boolean {
  return ref.startsWith('//') || (SCHEME.test(ref) && !ref.startsWith('data:'));
}

/**
 * 파일 경로 기준으로 참조를 작업 공간 경로로 푼다. `/`로 시작하면 작업 공간 루트 기준이다.
 * 외부 주소이거나 작업 공간 밖(..로 루트 위)을 가리키면 null.
 */
export function resolveRef(from: string, ref: string): string | null {
  if (isExternalRef(ref) || ref.startsWith('data:')) return null;
  const clean = ref.split(/[?#]/)[0] ?? '';
  const parts = clean.startsWith(PATH_SEPARATOR) ? [] : from.split(PATH_SEPARATOR).slice(0, -1);
  for (const part of clean.split(PATH_SEPARATOR)) {
    if (part === '..') {
      if (parts.length === 0) return null;
      parts.pop();
    } else if (part !== '.' && part !== '') {
      parts.push(part);
    }
  }
  return parts.length === 0 ? null : parts.join(PATH_SEPARATOR);
}

function textDataUrl(text: string, type: string): string {
  return `data:${type};charset=utf-8,${encodeURIComponent(text)}`;
}

class Builder {
  readonly needsBuild = new Set<string>();
  readonly issues: RunIssue[] = [];
  private readonly modules = new Map<string, string>();
  private readonly lookup: (path: string) => RunFile | undefined;

  constructor(lookup: (path: string) => RunFile | undefined) {
    this.lookup = lookup;
  }

  private issue(kind: RunIssueKind, ref: string, from: string): void {
    this.issues.push({ kind, ref, from });
  }

  /** 참조를 작업 공간 파일로 푼다. 외부·누락은 문제로 남기고 null */
  file(from: string, ref: string): RunFile | null {
    if (isExternalRef(ref)) {
      this.issue('external', ref, from);
      return null;
    }
    const path = resolveRef(from, ref);
    const file = path === null ? undefined : this.lookup(path);
    if (!file) {
      this.issue('missing', ref, from);
      return null;
    }
    return file;
  }

  /** 이미지 등 미디어 참조를 data URL로. 풀 수 없으면 null */
  mediaUrl(from: string, ref: string): string | null {
    if (ref.startsWith('data:') || ref.startsWith('#')) return ref;
    const file = this.file(from, ref);
    if (!file) return null;
    if (file.kind === 'image') return file.content;
    if (SVG_EXTENSION.test(file.path)) return textDataUrl(file.content, 'image/svg+xml');
    this.issue('missing', ref, from);
    return null;
  }

  /** CSS 파일 하나: @import는 펼쳐 넣고 url()은 data URL로 바꾼다. 빌드가 필요하면 null */
  css(file: RunFile, stack: readonly string[] = []): string | null {
    if (NEEDS_BUILD_EXTENSIONS.test(file.path) || TAILWIND_SOURCE.test(file.content)) {
      this.needsBuild.add(file.path);
      return null;
    }
    if (stack.includes(file.path)) {
      this.issue('cycle', file.path, stack.at(-1) ?? file.path);
      return '';
    }
    const nextStack = [...stack, file.path];
    const imported = file.content.replace(CSS_IMPORT, (_all, _q, ref: string, media: string) => {
      const target = this.file(file.path, ref);
      if (!target) return '';
      const css = this.css(target, nextStack) ?? '';
      return media.trim() === '' ? css : `@media ${media.trim()} {\n${css}\n}`;
    });
    return imported.replace(CSS_URL, (all, _q, ref: string) => {
      const url = this.mediaUrl(file.path, ref);
      return url === null ? all : `url("${url}")`;
    });
  }

  /** 모듈의 상대 import를 data URL로 바꾼 소스. 순환이면 빈 모듈로 끊는다 */
  moduleSource(source: string, from: string, stack: readonly string[]): string {
    return source.replace(MODULE_SPECIFIER, (all, head: string, quote: string, spec: string) => {
      if (!spec.startsWith('.') && !spec.startsWith(PATH_SEPARATOR)) {
        if (!spec.startsWith('data:'))
          this.issue(isExternalRef(spec) ? 'external' : 'bare-import', spec, from);
        return all;
      }
      const file = this.file(from, spec);
      if (!file) return all;
      return `${head}${quote}${this.moduleUrl(file, [...stack, from])}${quote}`;
    });
  }

  moduleUrl(file: RunFile, stack: readonly string[]): string {
    if (this.requiresBuild(file)) return EMPTY_MODULE;
    if (stack.includes(file.path)) {
      this.issue('cycle', file.path, stack.at(-1) ?? file.path);
      return EMPTY_MODULE;
    }
    const cached = this.modules.get(file.path);
    if (cached !== undefined) return cached;
    const url = textDataUrl(this.moduleSource(file.content, file.path, stack), 'text/javascript');
    this.modules.set(file.path, url);
    return url;
  }

  /** 빌드가 필요한 파일이면 기록하고 true */
  requiresBuild(file: RunFile): boolean {
    if (!NEEDS_BUILD_EXTENSIONS.test(file.path)) return false;
    this.needsBuild.add(file.path);
    return true;
  }
}

interface LinkedStyle extends RunStyle {
  element: Element;
}

/** <link rel="stylesheet">를 <style>로 바꾼다. 내용은 직렬화할 때 넣는다 */
function linkStyles(doc: Document, entry: string, builder: Builder): LinkedStyle[] {
  const linked: LinkedStyle[] = [];
  for (const link of Array.from(doc.querySelectorAll('link[rel~="stylesheet"][href]'))) {
    const file = builder.file(entry, link.getAttribute('href') ?? '');
    const css = file === null ? null : builder.css(file);
    if (file === null || css === null) {
      link.remove();
      continue;
    }
    const style = doc.createElement('style');
    style.setAttribute(RUN_STYLE_ATTRIBUTE, file.path);
    link.replaceWith(style);
    linked.push({ path: file.path, css, element: style });
  }
  return linked;
}

function rewriteMedia(doc: Document, entry: string, builder: Builder): void {
  for (const [tag, attribute] of MEDIA_ATTRIBUTES) {
    for (const element of Array.from(doc.querySelectorAll(`${tag}[${attribute}]`))) {
      const url = builder.mediaUrl(entry, element.getAttribute(attribute) ?? '');
      if (url !== null) element.setAttribute(attribute, url);
    }
  }
}

/** classic 스크립트는 인라인으로, 모듈은 data URL 그래프로 바꾼다 */
function rewriteScripts(doc: Document, entry: string, builder: Builder): void {
  for (const script of Array.from(doc.querySelectorAll('script'))) {
    const isModule = script.getAttribute('type') === 'module';
    const src = script.getAttribute('src');
    if (src === null) {
      if (isModule) script.textContent = builder.moduleSource(script.textContent ?? '', entry, []);
      continue;
    }
    const file = builder.file(entry, src);
    if (file === null) {
      script.remove();
    } else if (isModule) {
      script.setAttribute('src', builder.moduleUrl(file, [entry]));
    } else if (builder.requiresBuild(file)) {
      script.remove();
    } else {
      script.removeAttribute('src');
      script.textContent = file.content.replace(SCRIPT_CLOSE, '<\\/script');
    }
  }
}

export function buildRunDocument(
  entry: string,
  lookup: (path: string) => RunFile | undefined,
): RunDocument | null {
  const page = lookup(entry);
  if (!page || page.kind !== 'text') return null;
  const builder = new Builder(lookup);
  const doc = new DOMParser().parseFromString(page.content, 'text/html');
  const linked = linkStyles(doc, entry, builder);
  rewriteMedia(doc, entry, builder);
  rewriteScripts(doc, entry, builder);

  const serialize = () => `<!doctype html>\n${doc.documentElement.outerHTML}`;
  const skeleton = serialize();
  for (const style of linked) {
    style.element.textContent = style.css.replace(STYLE_CLOSE, '<\\/style');
  }
  return {
    html: serialize(),
    skeleton,
    styles: linked.map(({ path, css }) => ({ path, css })),
    needsBuild: [...builder.needsBuild],
    issues: builder.issues,
  };
}
