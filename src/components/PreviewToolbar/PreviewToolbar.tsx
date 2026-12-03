import {
  CATEGORY_LABELS,
  DESIGN_CATEGORIES,
  DEVICE_LABELS,
  PREVIEW_DEVICES,
} from '../../core/categories';
import type { DesignCategory, PreviewDevice } from '../../types/palettekit';
import { Select } from '../Select/Select';
import styles from './PreviewToolbar.module.scss';

interface HistoryControls {
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
}

interface PreviewToolbarProps {
  category: DesignCategory;
  device: PreviewDevice;
  onDeviceChange: (device: PreviewDevice) => void;
  /** 작업 공간에서만: 카테고리 전환. 새 탭은 작업 공간의 카테고리를 따라가므로 생략한다 */
  onCategoryChange?: (category: DesignCategory) => void;
  /** 작업 공간에서만: 뒤로·앞으로·새로고침 */
  history?: HistoryControls;
  /** 작업 공간에서만: 새 탭으로 열기 */
  onOpenWindow?: () => void;
  /** 전체 화면을 지원하지 않으면 생략한다 */
  onFullscreen?: () => void;
}

const CATEGORY_OPTIONS = DESIGN_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }));
const DEVICE_OPTIONS = PREVIEW_DEVICES.map((d) => ({ value: d, label: DEVICE_LABELS[d] }));

/** 브라우저 모양의 프리뷰 도구 막대 */
export function PreviewToolbar({
  category,
  device,
  onDeviceChange,
  onCategoryChange,
  history,
  onOpenWindow,
  onFullscreen,
}: PreviewToolbarProps) {
  return (
    <div className={styles.toolbar}>
      {history && (
        <>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="뒤로"
            title="뒤로"
            disabled={!history.canGoBack}
            onClick={history.onBack}
          >
            ‹
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="앞으로"
            title="앞으로"
            disabled={!history.canGoForward}
            onClick={history.onForward}
          >
            ›
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="새로고침"
            title="새로고침"
            onClick={history.onReload}
          >
            ↻
          </button>
        </>
      )}
      <output className={styles.url} aria-label="프리뷰 주소">
        Preview: /{category}
      </output>
      {onCategoryChange && (
        <Select
          label="디자인 카테고리"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={onCategoryChange}
        />
      )}
      <Select label="화면 폭" options={DEVICE_OPTIONS} value={device} onChange={onDeviceChange} />
      {onOpenWindow && (
        <button
          type="button"
          className={styles.iconButton}
          aria-label="새 탭으로 열기"
          title="새 탭으로 열기 (실시간 연동)"
          onClick={onOpenWindow}
        >
          ↗
        </button>
      )}
      <button
        type="button"
        className={styles.iconButton}
        aria-label="전체 화면"
        title="전체 화면"
        disabled={!onFullscreen}
        onClick={onFullscreen}
      >
        ⛶
      </button>
    </div>
  );
}
