// 파일 트리와 편집기가 함께 쓰는 파일 표시 정보 (작업 공간 파일 → 아이콘·구문 강조 언어)
import { baseName, type WorkspaceFile } from '@/core/workspace';
import type { CodeLanguage } from '@/hooks/useHighlightedCode';
import type { StyleFormat } from '@/types/palettekit';
import type { FileKind } from '@/components/shared/FileIcon/FileIcon';

/** 파일 종류별 구문 강조 언어. Tailwind v4 출력(@theme)은 CSS 문법이다. */
export const FILE_LANGUAGES: Record<FileKind, CodeLanguage> = {
  html: 'html',
  css: 'css',
  scss: 'scss',
  tailwind: 'css',
  js: 'javascript',
  md: 'markdown',
  text: 'markdown',
  image: 'markdown',
};

const STYLE_FILE_KINDS: Record<StyleFormat, FileKind> = {
  css: 'css',
  scss: 'scss',
  tailwind: 'tailwind',
  'tailwind-v3': 'js',
};

const EXTENSION_KINDS: Record<string, FileKind> = {
  html: 'html',
  svg: 'html',
  css: 'css',
  scss: 'scss',
  js: 'js',
  ts: 'js',
  json: 'js',
  md: 'md',
  txt: 'text',
};

/** 파일 아이콘 종류. 출력 파일은 출처, 나머지는 확장자로 고른다 */
export function fileKindOf(file: WorkspaceFile): FileKind {
  if (file.kind === 'image') return 'image';
  if (file.origin?.kind === 'style') return STYLE_FILE_KINDS[file.origin.format];
  if (file.origin?.kind === 'html') return 'html';
  if (file.origin?.kind === 'layout') return 'css';
  const name = baseName(file.path);
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';
  return EXTENSION_KINDS[ext] ?? 'text';
}
