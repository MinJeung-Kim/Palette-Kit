import { DEVICE_LABELS, PREVIEW_DEVICES } from '@/core/categories';
import type { PreviewDevice } from '@/types/palettekit';
import { Icon } from '@/components/shared/Icon/Icon';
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

/** 작업 공간에서만: 콘솔 열기·닫기. 경고·오류 수를 아이콘에 붙인다 */
interface ConsoleToggle {
  open: boolean;
  /** 경고·오류 수 (0이면 표시하지 않는다) */
  count: number;
  onToggle: () => void;
}

interface PreviewToolbarProps {
  /** 주소 표시줄에 보일 실행 중인 페이지 경로 */
  address: string;
  device: PreviewDevice;
  onDeviceChange: (device: PreviewDevice) => void;
  /** 작업 공간에서만: 뒤로·앞으로·새로고침 */
  history?: HistoryControls;
  consoleToggle?: ConsoleToggle;
  /** 작업 공간에서만: 새 탭으로 열기 */
  onOpenWindow?: () => void;
  /** 전체 화면을 지원하지 않으면 생략한다 */
  onFullscreen?: () => void;
}

const DEVICE_OPTIONS = PREVIEW_DEVICES.map((d) => ({ value: d, label: DEVICE_LABELS[d] }));

function consoleLabel({ open, count }: ConsoleToggle): string {
  const action = open ? '콘솔 닫기' : '콘솔 열기';
  return count > 0 ? `${action} (경고·오류 ${count}개)` : action;
}

/** 브라우저 모양의 프리뷰 도구 막대 */
export function PreviewToolbar({
  address,
  device,
  onDeviceChange,
  history,
  consoleToggle,
  onOpenWindow,
  onFullscreen,
}: PreviewToolbarProps) {
  return (
    <div className={styles.toolbar}>
      {history && (
        <>
          <IconButton label="뒤로" disabled={!history.canGoBack} onClick={history.onBack}>
            <Icon name="chevronLeft" />
          </IconButton>
          <IconButton label="앞으로" disabled={!history.canGoForward} onClick={history.onForward}>
            <Icon name="chevronRight" />
          </IconButton>
          <IconButton label="새로고침" hint="처음부터 다시 실행" onClick={history.onReload}>
            <Icon name="refresh" />
          </IconButton>
        </>
      )}
      <output className={styles.url} aria-label="프리뷰 주소">
        /{address}
      </output>
      <Select
        label="화면 폭"
        size="sm"
        options={DEVICE_OPTIONS}
        value={device}
        onChange={onDeviceChange}
      />
      {consoleToggle && (
        <span className={styles.badgeHost}>
          <IconButton label={consoleLabel(consoleToggle)} onClick={consoleToggle.onToggle}>
            <Icon name="terminal" />
          </IconButton>
          {consoleToggle.count > 0 && (
            <span className={styles.badge} aria-hidden="true">
              {consoleToggle.count}
            </span>
          )}
        </span>
      )}
      {onOpenWindow && (
        <IconButton
          label="새 탭으로 열기"
          hint="새 탭으로 열기 (실시간 연동)"
          onClick={onOpenWindow}
        >
          <Icon name="externalLink" />
        </IconButton>
      )}
      <IconButton label="전체 화면" disabled={!onFullscreen} onClick={onFullscreen}>
        <Icon name="maximize" />
      </IconButton>
    </div>
  );
}
