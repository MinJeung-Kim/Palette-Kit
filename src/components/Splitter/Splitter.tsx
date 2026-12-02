import clsx from 'clsx';
import { useState, type KeyboardEvent, type PointerEvent } from 'react';

import styles from './Splitter.module.scss';

const STEP = 16;
const STEP_LARGE = 64;

interface SplitterProps {
  /** vertical: 세로 바로 너비를 바꾼다 / horizontal: 가로 바로 높이를 바꾼다 */
  orientation: 'vertical' | 'horizontal';
  /** 무엇의 크기를 바꾸는지 (보조 기술용) */
  label: string;
  /** 조절 대상의 현재 크기(px) */
  size: number;
  min: number;
  max: number;
  /** 새 크기(px). min~max로 맞춘 값을 넘긴다 */
  onResize: (size: number) => void;
  /** 더블클릭: 기본 크기로 되돌린다 */
  onReset: () => void;
}

/**
 * 패널 경계의 분할 바. 끌기와 키보드(화살표 16px, Shift 64px, Home/End)로 크기를 바꾼다.
 * 끄는 동안의 상태는 body의 data-resizing 속성으로 표시한다 (공용 클래스와 이름이 겹치지 않게).
 */
export function Splitter({ orientation, label, size, min, max, onResize, onReset }: SplitterProps) {
  const [dragging, setDragging] = useState(false);
  const axis = orientation === 'vertical' ? 'x' : 'y';
  const clamp = (value: number) => Math.min(max, Math.max(min, value));

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const target = event.currentTarget;
    const startPos = axis === 'x' ? event.clientX : event.clientY;
    const startSize = size;
    target.setPointerCapture(event.pointerId);
    setDragging(true);
    document.body.dataset.resizing = axis;

    const handleMove = (moveEvent: globalThis.PointerEvent) => {
      const pos = axis === 'x' ? moveEvent.clientX : moveEvent.clientY;
      onResize(clamp(startSize + (pos - startPos)));
    };
    const handleUp = () => {
      setDragging(false);
      delete document.body.dataset.resizing;
      target.removeEventListener('pointermove', handleMove);
      target.removeEventListener('pointerup', handleUp);
      target.removeEventListener('pointercancel', handleUp);
    };
    target.addEventListener('pointermove', handleMove);
    target.addEventListener('pointerup', handleUp);
    target.addEventListener('pointercancel', handleUp);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? STEP_LARGE : STEP;
    const less = axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
    const more = axis === 'x' ? 'ArrowRight' : 'ArrowDown';
    const next: Record<string, number> = {
      [less]: size - step,
      [more]: size + step,
      Home: min,
      End: max,
    };
    const value = next[event.key];
    if (value === undefined) return;
    event.preventDefault();
    onResize(clamp(value));
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={orientation}
      aria-valuenow={Math.round(size)}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(max)}
      className={clsx(styles.splitter, styles[orientation], dragging && styles.dragging)}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      onDoubleClick={onReset}
    />
  );
}
