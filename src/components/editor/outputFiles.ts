// 파일 트리와 편집기가 함께 쓰는 파일 정보 (앱이 만드는 가상 파일과 연결한 폴더의 wiki 문서)
import { STYLE_FILE_NAMES } from '@/core/categories';
import { wireframeFileName, wireframeHtml } from '@/core/wireframeSource';
import { type TopEditorTab, wikiFileNameOf } from '@/store/useStudioStore';
import type { CodeLanguage } from '@/hooks/useHighlightedCode';
import type { DesignCategory, StyleFormat, WikiDoc } from '@/types/palettekit';
import type { FileKind } from '@/components/shared/FileIcon/FileIcon';

/** 파일 종류별 구문 강조 언어. Tailwind v4 출력(@theme)은 CSS 문법이다. */
export const FILE_LANGUAGES: Record<FileKind, CodeLanguage> = {
  html: 'html',
  css: 'css',
  scss: 'scss',
  tailwind: 'css',
  js: 'javascript',
  md: 'markdown',
};

export const STYLE_FILE_KINDS: Record<StyleFormat, FileKind> = {
  css: 'css',
  scss: 'scss',
  tailwind: 'tailwind',
  'tailwind-v3': 'js',
};

export function styleFileLabel(format: StyleFormat): string {
  return STYLE_FILE_NAMES[format];
}

export interface TopEditorFile {
  label: string;
  kind: FileKind;
  content: string;
}

/**
 * 위 편집기 탭이 가리키는 파일: 카테고리 HTML 또는 wiki 문서 (읽기 전용 텍스트).
 * HTML은 아래 편집기에서 고른 스타일 형식(styleFormat)을 연결하고 그 형식의 클래스로 보여 준다.
 */
export function topEditorFile(
  tab: TopEditorTab,
  category: DesignCategory,
  wikiDocs: readonly WikiDoc[],
  styleFormat: StyleFormat | null,
): TopEditorFile {
  const fileName = wikiFileNameOf(tab);
  if (fileName === null) {
    return {
      label: wireframeFileName(category),
      kind: 'html',
      content: wireframeHtml(category, styleFormat),
    };
  }
  const doc = wikiDocs.find((d) => d.fileName === fileName);
  return { label: fileName, kind: 'md', content: doc?.content ?? '' };
}
