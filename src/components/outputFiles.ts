// 파일 트리와 편집기가 함께 쓰는 출력 파일 정보 (앱이 만드는 가상 파일)
import { STYLE_FILE_NAMES } from '../core/categories';
import type { StyleFormat } from '../types/palettekit';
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
