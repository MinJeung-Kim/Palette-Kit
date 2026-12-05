import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState } from 'react';

import { hexToHsv, type Hsv, hsvToHex, toHexColor, WCAG_AA_CONTRAST } from '@/core/colorEngine';
import type { HexColor } from '@/types/palettekit';
import type { CssVariableStyle } from '@/types/style';
import { Button } from '@/components/shared/Button/Button';
import { TextInput } from '@/components/shared/TextInput/TextInput';
import styles from './ColorPad.module.scss';

interface ColorPadProps {
  /** 역할 이름 (Bg, Primary 등) */
  roleLabel: string;
  color: HexColor;
  /** 글자 색이면 배경 대비. 아니면 null */
  contrast: number | null;
  /** 고르는 동안 바로 반영한다 */
  onChange: (color: HexColor) => void;
  onClose: () => void;
}

const HUE_MAX = 359;
const PERCENT = 100;
const KEY_STEP = 0.01;
const KEY_STEP_LARGE = 0.1;

function padStyle(hsv: Hsv): CssVariableStyle {
  return {
    '--pad-hue': String(hsv.h),
    '--pad-color': hsvToHex(hsv),
    '--pad-x': `${hsv.s * PERCENT}%`,
    '--pad-y': `${(1 - hsv.v) * PERCENT}%`,
  };
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * 직접 만든 컬러 패드 (#42): 채도·명도 사각형, 색상 막대, HEX 입력.
 * 마우스로 끌거나 방향키(Shift는 10%)로 고르고, Esc·바깥 클릭·[완료]로 닫는다.
 */
export function ColorPad({ roleLabel, color, contrast, onChange, onClose }: ColorPadProps) {
  // 채도가 0이면 HEX에서 색상을 되찾을 수 없어, 패드 안에서는 HSV를 따로 기억한다
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(color));
  const [hexDraft, setHexDraft] = useState<string>(color);
  const [hexInvalid, setHexInvalid] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [onClose]);

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  const commit = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setHexDraft(hex);
    setHexInvalid(false);
    onChange(hex);
  };

  const pickFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    commit({
      ...hsv,
      s: clamp((event.clientX - rect.left) / rect.width),
      v: clamp(1 - (event.clientY - rect.top) / rect.height),
    });
  };

  const handleAreaKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
    const moves: Record<string, Partial<Hsv>> = {
      ArrowLeft: { s: clamp(hsv.s - step) },
      ArrowRight: { s: clamp(hsv.s + step) },
      ArrowUp: { v: clamp(hsv.v + step) },
      ArrowDown: { v: clamp(hsv.v - step) },
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    commit({ ...hsv, ...move });
  };

  const applyHex = () => {
    const hex = toHexColor(hexDraft);
    if (!hex) {
      setHexInvalid(true);
      return;
    }
    setHexInvalid(false);
    setHsv(hexToHsv(hex));
    setHexDraft(hex);
    onChange(hex);
  };

  const handleRootKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    }
  };

  return (
    <div
      ref={rootRef}
      className={styles.pad}
      role="dialog"
      aria-labelledby={titleId}
      style={padStyle(hsv)}
      onKeyDown={handleRootKey}
    >
      <p id={titleId} className={styles.title}>
        {roleLabel} 색 고르기
      </p>
      <div
        ref={areaRef}
        className={styles.area}
        role="slider"
        tabIndex={0}
        aria-label="채도·명도 (←→ 채도, ↑↓ 명도)"
        aria-valuemin={0}
        aria-valuemax={PERCENT}
        aria-valuenow={Math.round(hsv.s * PERCENT)}
        aria-valuetext={`채도 ${Math.round(hsv.s * PERCENT)}%, 명도 ${Math.round(hsv.v * PERCENT)}%`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pickFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pickFromPointer(event);
        }}
        onKeyDown={handleAreaKey}
      >
        <span className={styles.thumb} aria-hidden="true" />
      </div>
      <input
        className={styles.hue}
        type="range"
        min={0}
        max={HUE_MAX}
        value={Math.round(hsv.h)}
        aria-label="색상"
        onChange={(event) => commit({ ...hsv, h: Number(event.target.value) })}
      />
      <div className={styles.row}>
        <span className={styles.preview} aria-hidden="true" />
        <TextInput
          value={hexDraft}
          onChange={setHexDraft}
          onBlur={applyHex}
          onKeyDown={(event) => {
            if (event.key === 'Enter') applyHex();
          }}
          aria-label={`${roleLabel} HEX`}
          size="sm"
          mono
          invalid={hexInvalid}
          spellCheck={false}
          className={styles.hex}
        />
        <Button size="sm" onClick={onClose}>
          완료
        </Button>
      </div>
      {hexInvalid && (
        <p className={styles.error} role="alert">
          #RRGGBB 형식으로 입력하세요
        </p>
      )}
      {contrast !== null && (
        <p className={contrast < WCAG_AA_CONTRAST ? styles.warn : styles.ok} role="status">
          배경 대비 {contrast.toFixed(1)}:1 ·{' '}
          {contrast < WCAG_AA_CONTRAST ? `기준(${WCAG_AA_CONTRAST}:1) 미달` : 'WCAG AA 통과'}
        </p>
      )}
    </div>
  );
}
