// 파일 트리와 편집기가 함께 쓰는 파일 정보 (앱이 만드는 가상 파일과 연결한 폴더의 wiki 문서)
import { STYLE_FILE_NAMES } from '../core/categories';
import { wireframeFileName, wireframeHtml } from '../core/wireframeSource';
import { type TopEditorTab, wikiFileNameOf } from '../store/useStudioStore';
import type { DesignCategory, StyleFormat, WikiDoc } from '../types/palettekit';
import type { FileKind } from './FileIcon/FileIcon';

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

/** 위 편집기 탭이 가리키는 파일: 카테고리 HTML 또는 wiki 문서 (읽기 전용 텍스트) */
export function topEditorFile(
  tab: TopEditorTab,
  category: DesignCategory,
  wikiDocs: readonly WikiDoc[],
): TopEditorFile {
  const fileName = wikiFileNameOf(tab);
  if (fileName === null) {
    return { label: wireframeFileName(category), kind: 'html', content: wireframeHtml(category) };
  }
  const doc = wikiDocs.find((d) => d.fileName === fileName);
  return { label: fileName, kind: 'md', content: doc?.content ?? '' };
}
