import clsx from 'clsx';

import { HARMONY_LABELS, HARMONY_RULES } from '@/core/categories';
import { usePalette } from '@/hooks/usePalette';
import { useCopyShareLink } from '@/hooks/useShareLink';
import { runViewTransition } from '@/lib/viewTransition';
import { type AppliedPalette, useStudioStore } from '@/store/useStudioStore';
import { BaseColorField } from '@/components/palette/BaseColorField/BaseColorField';
import { Button } from '@/components/shared/Button/Button';
import { Select } from '@/components/shared/Select/Select';
import { SwatchList } from '@/components/palette/SwatchList/SwatchList';
import styles from './PaletteBar.module.scss';
import { SHARE_COPY_MESSAGES } from './shareMessages';

interface PaletteBarProps {
  /** 공유 링크 복사 결과 같은 짧은 안내를 띄운다 */
  onNotify: (message: string) => void;
}

const HARMONY_OPTIONS = HARMONY_RULES.map((rule) => ({ value: rule, label: HARMONY_LABELS[rule] }));

function sourceLabel(applied: AppliedPalette | null): string {
  if (!applied) return '색채학 조화';
  if (applied.source === 'shared') return '공유받은 팔레트';
  return `AI 추천 · ${applied.label ?? ''}`;
}

/**
 * 팔레트 바: 제어 항목을 헤더 아래에 가로로 넓게 펼친다.
 * 맨 앞에 지금 팔레트의 출처를 보여 주고, AI 후보·공유 팔레트를 쓰는 중이면 색채학으로 돌아갈 수 있다.
 * 기준색·조화 규칙을 바꿔도 색채학 팔레트로 돌아간다.
 * [공유 링크 복사]는 키·폴더 없이 늘 동작한다.
 */
export function PaletteBar({ onNotify }: PaletteBarProps) {
  const palette = usePalette();
  const applied = useStudioStore((s) => s.appliedPalette);
  const baseColor = useStudioStore((s) => s.baseColor);
  const harmonyRule = useStudioStore((s) => s.harmonyRule);
  const setBaseColor = useStudioStore((s) => s.setBaseColor);
  const setHarmonyRule = useStudioStore((s) => s.setHarmonyRule);
  const clearAppliedPalette = useStudioStore((s) => s.clearAppliedPalette);
  const copyShareLink = useCopyShareLink();

  const handleShare = async () => {
    const copied = await copyShareLink();
    onNotify(copied ? SHARE_COPY_MESSAGES.copied : SHARE_COPY_MESSAGES.failed);
  };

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
        <Button size="sm" onClick={() => runViewTransition(clearAppliedPalette)}>
          색채학으로 돌아가기
        </Button>
      )}
      <BaseColorField
        value={baseColor}
        onChange={(c) => runViewTransition(() => setBaseColor(c))}
      />
      <label className={styles.control}>
        조화 규칙
        <Select
          label="조화 규칙"
          options={HARMONY_OPTIONS}
          value={harmonyRule}
          onChange={(rule) => runViewTransition(() => setHarmonyRule(rule))}
        />
      </label>
      <SwatchList palette={palette} />
      <Button
        size="sm"
        className={styles.share}
        title="카테고리와 색 HEX만 담은 링크를 복사합니다"
        onClick={() => void handleShare()}
      >
        <span aria-hidden="true">🔗</span> 공유 링크 복사
      </Button>
    </div>
  );
}
