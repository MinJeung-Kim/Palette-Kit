import type { ReactNode } from 'react';

import styles from './FileIcon.module.scss';

export type FileKind = 'html' | 'css' | 'scss' | 'tailwind' | 'js' | 'md' | 'text' | 'image';

// VS Code Material Icon Theme의 색·형태를 본떠 직접 그린 32×32 아이콘
const ICON_COLORS: Record<FileKind, string> = {
  html: '#e65100',
  css: '#42a5f5',
  scss: '#ec407a',
  tailwind: '#4db6ac',
  js: '#ffca28',
  md: '#42a5f5',
  text: '#90a4ae',
  image: '#26a69a',
};

const JS_LETTER_COLOR = '#212121';
const SCSS_LETTER_COLOR = '#ffffff';

const SHIELD = 'M4 4l2 22 10 2 10-2 2-22z';

const SHAPES: Record<FileKind, (color: string) => ReactNode> = {
  html: (color) => (
    <path
      fill={color}
      fillRule="evenodd"
      d={`${SHIELD}M8.3 8h15.4l-.3 3H12l.3 2h10.6l-1.1 9.8L16 24.6l-5.8-1.8-.4-4.8h3l.2 2.5 3 .9 3-.9.4-4.5H9z`}
    />
  ),
  css: (color) => (
    <path
      fill={color}
      fillRule="evenodd"
      d={`${SHIELD}M8.3 8h15.4l-1.9 14.8L16 24.6l-5.8-1.8-.4-4.8h3l.2 2.5 3 .9 3-.9.4-4.5H9.4l-.3-3h10.6l.3-2H8.6z`}
    />
  ),
  scss: (color) => (
    <>
      <circle cx="16" cy="16" r="13" fill={color} />
      <path
        fill="none"
        stroke={SCSS_LETTER_COLOR}
        strokeLinecap="round"
        strokeWidth="2.4"
        d="M20.5 10.5c-2-1.4-6.6-1.6-7.6.9-.9 2.3 2.4 3.3 4.4 4.1s3.9 2.1 2.9 4.2c-1.1 2.3-5.6 2.1-7.7.3"
      />
    </>
  ),
  tailwind: (color) => (
    <path
      fill={color}
      d="M16 8c-3.6 0-5.8 1.8-6.7 5.3 1.3-1.8 2.9-2.4 4.7-2 1 .3 1.8 1 2.6 1.8 1.3 1.3 2.8 2.9 6.1 2.9 3.6 0 5.8-1.8 6.7-5.3-1.3 1.8-2.9 2.4-4.7 2-1-.3-1.8-1-2.6-1.8C20.8 9.6 19.3 8 16 8zm-6.7 8c-3.6 0-5.8 1.8-6.7 5.3 1.3-1.8 2.9-2.4 4.7-2 1 .3 1.8 1 2.6 1.8 1.3 1.3 2.8 2.9 6.1 2.9 3.6 0 5.8-1.8 6.7-5.3-1.3 1.8-2.9 2.4-4.7 2-1-.3-1.8-1-2.6-1.8C14.1 17.6 12.6 16 9.3 16z"
    />
  ),
  js: (color) => (
    <>
      <rect x="4" y="4" width="24" height="24" rx="2" fill={color} />
      <path
        fill="none"
        stroke={JS_LETTER_COLOR}
        strokeLinecap="round"
        strokeWidth="2.2"
        d="M14 14v7.5a2.5 2.5 0 0 1-4.6 1.3M23.5 15.2a3 3 0 0 0-2.6-1.4c-1.5 0-2.6.9-2.6 2.1 0 2.9 5.6 1.8 5.6 4.9 0 1.3-1.2 2.4-2.9 2.4-1.4 0-2.6-.7-3.1-1.8"
      />
    </>
  ),
  md: (color) => (
    <path
      fill={color}
      d="M1 9v14h4.5v-8l3.5 4.5 3.5-4.5v8H17V9h-4.5L9 13.5 5.5 9zm21 0v8h-3.5l6 6.5 6-6.5H27V9z"
    />
  ),
  // 접힌 모서리가 있는 문서
  text: (color) => <path fill={color} d="M8 3h11l7 7v19H8zm11 1.5V10h5.5z" />,
  // 산과 해가 있는 액자
  image: (color) => (
    <path
      fill={color}
      fillRule="evenodd"
      d="M3 6h26v20H3zm3 3v12.5l6-7 4.5 5 3-3 6.5 6V9zm16 2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"
    />
  ),
};

/** 파일 종류 아이콘. 장식용이라 보조 기술에서는 숨긴다 (파일 이름이 함께 있다). */
export function FileIcon({ kind }: { kind: FileKind }) {
  return (
    <svg className={styles.icon} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {SHAPES[kind](ICON_COLORS[kind])}
    </svg>
  );
}
