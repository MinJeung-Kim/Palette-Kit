import { HARMONY_LABELS, HARMONY_RULES } from '@/core/categories';
import { contrastRatio } from '@/core/colorEngine';
import { contrastWarnings } from '@/core/paletteEdit';
import { usePalette } from '@/hooks/usePalette';
import { useCopyShareLink } from '@/hooks/useShareLink';
import { runViewTransition } from '@/lib/viewTransition';
import { useStudioStore } from '@/store/useStudioStore';
import { Button } from '@/components/shared/Button/Button';
import { Icon } from '@/components/shared/Icon/Icon';
import { Select } from '@/components/shared/Select/Select';
import { SwatchList } from '@/components/palette/SwatchList/SwatchList';
import styles from './PaletteBar.module.scss';
import { SHARE_COPY_MESSAGES } from './shareMessages';

interface PaletteBarProps {
  /** 공유 링크 복사 결과 같은 짧은 안내를 띄운다 */
  onNotify: (message: string) => void;
}

const HARMONY_OPTIONS = HARMONY_RULES.map((rule) => ({ value: rule, label: HARMONY_LABELS[rule] }));

/**
 * 팔레트 바: 조화 규칙, 지금 팔레트 7색, [공유 링크 복사]를 헤더 아래에 가로로 펼친다.
 * 스와치를 누르면 컬러 패드로 그 색을 직접 고친다 (#42).
 * 조화 규칙을 바꾸면 AI 후보·공유 팔레트 대신 색채학 팔레트로 돌아간다.
 * [공유 링크 복사]는 키 없이 늘 동작한다.
 */
export function PaletteBar({ onNotify }: PaletteBarProps) {
  const palette = usePalette();
  const harmonyRule = useStudioStore((s) => s.harmonyRule);
  const setHarmonyRule = useStudioStore((s) => s.setHarmonyRule);
  const setPaletteColor = useStudioStore((s) => s.setPaletteColor);
  const copyShareLink = useCopyShareLink();

  const handleShare = async () => {
    const copied = await copyShareLink();
    onNotify(copied ? SHARE_COPY_MESSAGES.copied : SHARE_COPY_MESSAGES.failed);
  };

  return (
    <div className={styles.bar}>
      <label className={styles.control}>
        조화 규칙
        <Select
          label="조화 규칙"
          options={HARMONY_OPTIONS}
          value={harmonyRule}
          onChange={(rule) => runViewTransition(() => setHarmonyRule(rule))}
        />
      </label>
      <SwatchList
        palette={palette}
        onEdit={setPaletteColor}
        warnings={contrastWarnings(palette)}
        contrastOf={(role) =>
          role === 'textPrimary' || role === 'textMuted'
            ? contrastRatio(palette.background, palette[role])
            : null
        }
      />
      <Button
        size="sm"
        className={styles.share}
        title="카테고리와 색 HEX만 담은 링크를 복사합니다"
        onClick={() => void handleShare()}
      >
        <Icon name="link" />
        공유 링크 복사
      </Button>
    </div>
  );
}
