import {
  CATEGORY_LABELS,
  DESIGN_CATEGORIES,
  DEVICE_LABELS,
  PREVIEW_DEVICES,
} from '@/core/categories';
import type { DesignCategory, PreviewDevice } from '@/types/palettekit';
import { Button } from '@/components/shared/Button/Button';
import { IconButton } from '@/components/shared/IconButton/IconButton';
import { Select } from '@/components/shared/Select/Select';
import styles from './PreviewToolbar.module.scss';

interface HistoryControls {
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
}

/** 작업 공간에서만: 자동 갱신 켜기·끄기와 [▶ 실행] */
interface RunControls {
  autoRefresh: boolean;
  onAutoRefreshChange: (enabled: boolean) => void;
  /** 자동 갱신을 끈 동안 실행하지 않은 변경이 있으면 true */
  pending: boolean;
  onRun: () => void;
}

interface PreviewToolbarProps {
  /** 주소 표시줄에 보일 실행 중인 페이지 경로 */
  address: string;
  device: PreviewDevice;
  onDeviceChange: (device: PreviewDevice) => void;
  /** 작업 공간에서만: 카테고리 전환. 새 탭은 작업 공간을 따라가므로 생략한다 */
  categorySelect?: { value: DesignCategory; onChange: (category: DesignCategory) => void };
  /** 작업 공간에서만: 뒤로·앞으로·새로고침 */
  history?: HistoryControls;
  run?: RunControls;
  /** 작업 공간에서만: 새 탭으로 열기 */
  onOpenWindow?: () => void;
  /** 전체 화면을 지원하지 않으면 생략한다 */
  onFullscreen?: () => void;
}

const CATEGORY_OPTIONS = DESIGN_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }));
const DEVICE_OPTIONS = PREVIEW_DEVICES.map((d) => ({ value: d, label: DEVICE_LABELS[d] }));

/** 브라우저 모양의 프리뷰 도구 막대 */
export function PreviewToolbar({
  address,
  device,
  onDeviceChange,
  categorySelect,
  history,
  run,
  onOpenWindow,
  onFullscreen,
}: PreviewToolbarProps) {
  return (
    <div className={styles.toolbar}>
      {history && (
        <>
          <IconButton label="뒤로" disabled={!history.canGoBack} onClick={history.onBack}>
            ‹
          </IconButton>
          <IconButton label="앞으로" disabled={!history.canGoForward} onClick={history.onForward}>
            ›
          </IconButton>
          <IconButton label="새로고침" hint="처음부터 다시 실행" onClick={history.onReload}>
            ↻
          </IconButton>
        </>
      )}
      <output className={styles.url} aria-label="프리뷰 주소">
        /{address}
      </output>
      {categorySelect && (
        <Select
          label="디자인 카테고리"
          size="sm"
          options={CATEGORY_OPTIONS}
          value={categorySelect.value}
          onChange={categorySelect.onChange}
        />
      )}
      <Select
        label="화면 폭"
        size="sm"
        options={DEVICE_OPTIONS}
        value={device}
        onChange={onDeviceChange}
      />
      {run && (
        <>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={run.autoRefresh}
              onChange={(event) => run.onAutoRefreshChange(event.target.checked)}
            />
            자동 갱신
          </label>
          <Button
            size="sm"
            tone="studio"
            title="Ctrl+Enter"
            aria-label={run.pending ? '실행 (바뀐 내용 있음)' : '실행'}
            onClick={run.onRun}
          >
            ▶ 실행
            {run.pending && (
              <span className={styles.pending} aria-hidden="true">
                ●
              </span>
            )}
          </Button>
        </>
      )}
      {onOpenWindow && (
        <IconButton
          label="새 탭으로 열기"
          hint="새 탭으로 열기 (실시간 연동)"
          onClick={onOpenWindow}
        >
          ↗
        </IconButton>
      )}
      <IconButton label="전체 화면" disabled={!onFullscreen} onClick={onFullscreen}>
        ⛶
      </IconButton>
    </div>
  );
}
