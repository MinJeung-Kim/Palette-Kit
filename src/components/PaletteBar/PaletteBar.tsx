import clsx from 'clsx';

import { HARMONY_LABELS, HARMONY_RULES } from '../../core/categories';
import { usePalette } from '../../hooks/usePalette';
import { runViewTransition } from '../../lib/viewTransition';
import { type AppliedPalette, useStudioStore } from '../../store/useStudioStore';
import { BaseColorField } from '../BaseColorField/BaseColorField';
import { SwatchList } from '../SwatchList/SwatchList';
import styles from './PaletteBar.module.scss';

function sourceLabel(applied: AppliedPalette | null): string {
  if (!applied) return '색채학 조화';
  if (applied.source === 'shared') return '공유받은 팔레트';
  return `AI 추천 · ${applied.label ?? ''}`;
}

/**
 * 팔레트 바: 제어 항목을 헤더 아래에 가로로 넓게 펼친다.
 * 맨 앞에 지금 팔레트의 출처를 보여 주고, AI 후보·공유 팔레트를 쓰는 중이면 색채학으로 돌아갈 수 있다.
 * 기준색·조화 규칙을 바꿔도 색채학 팔레트로 돌아간다.
 */
export function PaletteBar() {
  const palette = usePalette();
  const applied = useStudioStore((s) => s.appliedPalette);
  const baseColor = useStudioStore((s) => s.baseColor);
  const harmonyRule = useStudioStore((s) => s.harmonyRule);
  const setBaseColor = useStudioStore((s) => s.setBaseColor);
  const setHarmonyRule = useStudioStore((s) => s.setHarmonyRule);
  const clearAppliedPalette = useStudioStore((s) => s.clearAppliedPalette);

  return (
    <div className={styles.bar}>
      <span
        className={clsx(styles.source, applied && styles[applied.source])}
        role="status"
        aria-label="팔레트 출처"
      >
        {sourceLabel(applied)}
      </span>
      {applied && (
        <button
          type="button"
          className={styles.button}
          onClick={() => runViewTransition(clearAppliedPalette)}
        >
          색채학으로 돌아가기
        </button>
      )}
      <BaseColorField
        value={baseColor}
        onChange={(c) => runViewTransition(() => setBaseColor(c))}
      />
      <label className={styles.control}>
        조화 규칙
        <select
          className={styles.select}
          value={harmonyRule}
          onChange={(event) => {
            const rule = HARMONY_RULES.find((r) => r === event.target.value);
            if (rule) runViewTransition(() => setHarmonyRule(rule));
          }}
        >
          {HARMONY_RULES.map((rule) => (
            <option key={rule} value={rule}>
              {HARMONY_LABELS[rule]}
            </option>
          ))}
        </select>
      </label>
      <SwatchList palette={palette} />
    </div>
  );
}
