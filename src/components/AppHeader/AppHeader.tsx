import { CATEGORY_LABELS, DESIGN_CATEGORIES } from '../../core/categories';
import { runViewTransition } from '../../lib/viewTransition';
import { useStudioStore } from '../../store/useStudioStore';
import { FolderConnection } from '../FolderConnection/FolderConnection';
import { SegmentedControl } from '../SegmentedControl/SegmentedControl';
import styles from './AppHeader.module.scss';

const CATEGORY_OPTIONS = DESIGN_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }));

/** 앱 헤더: 로고, 제목, 카테고리 탭, 키·폴더 상태 */
export function AppHeader() {
  const category = useStudioStore((s) => s.category);
  const navigate = useStudioStore((s) => s.navigate);

  return (
    <header className={styles.header}>
      <span className={styles.logo} aria-hidden="true">
        PK
      </span>
      <div className={styles.title}>
        <h1>PaletteKit</h1>
        <span>무제 팔레트 · 오프라인</span>
      </div>
      <SegmentedControl
        label="디자인 카테고리"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={(next) => runViewTransition(() => navigate(next))}
      />
      <span className={styles.spacer} />
      <div className={styles.status}>
        <span>API 키 없음</span>
        <span aria-hidden="true">·</span>
        <FolderConnection />
      </div>
    </header>
  );
}
