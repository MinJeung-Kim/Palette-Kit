import { HARMONY_LABELS, HARMONY_RULES } from '../../core/categories';
import { usePalette } from '../../hooks/usePalette';
import { runViewTransition } from '../../lib/viewTransition';
import { useStudioStore } from '../../store/useStudioStore';
import { BaseColorField } from '../BaseColorField/BaseColorField';
import { SegmentedControl } from '../SegmentedControl/SegmentedControl';
import { SwatchList } from '../SwatchList/SwatchList';
import styles from './PaletteBar.module.scss';

const MODE_OPTIONS = [
  { value: 'harmony', label: '색채학 조화' },
  { value: 'ai', label: 'AI + Wiki', disabled: true, hint: 'API 키가 필요합니다 (다음 단계)' },
] as const;

/** 팔레트 바: 제어 항목을 헤더 아래에 가로로 넓게 펼친다 */
export function PaletteBar() {
  const palette = usePalette();
  const baseColor = useStudioStore((s) => s.baseColor);
  const harmonyRule = useStudioStore((s) => s.harmonyRule);
  const setBaseColor = useStudioStore((s) => s.setBaseColor);
  const setHarmonyRule = useStudioStore((s) => s.setHarmonyRule);

  return (
    <div className={styles.bar}>
      <SegmentedControl
        label="생성 모드"
        options={MODE_OPTIONS}
        value="harmony"
        onChange={() => {}}
      />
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
