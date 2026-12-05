import type { CSSProperties } from 'react';

/** CSS 변수(--*)를 담는 style 객체 타입. 타입 단언 없이 CSSProperties로 넘길 수 있다. */
export type CssVariableStyle = CSSProperties & Record<`--${string}`, string>;
