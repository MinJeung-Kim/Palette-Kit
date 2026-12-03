import clsx from 'clsx';

import styles from './FileIcon.module.scss';

export type FileKind = 'html' | 'css' | 'scss' | 'tailwind' | 'js' | 'md';

const LETTERS: Record<FileKind, string> = {
  html: 'H',
  css: 'C',
  scss: 'S',
  tailwind: 'TW',
  js: 'JS',
  md: 'M',
};

/** 파일 종류 배지. 장식용이라 보조 기술에서는 숨긴다 (파일 이름이 함께 있다). */
export function FileIcon({ kind }: { kind: FileKind }) {
  return (
    <span className={clsx(styles.icon, styles[kind])} aria-hidden="true">
      {LETTERS[kind]}
    </span>
  );
}
