import type { RefObject } from 'react';

import type { RunnerStatus } from '@/hooks/useRunnerFrame';
import { RUNNER_PAGE_PATH } from '@/runner/runnerPage';
import type { PreviewDevice } from '@/types/palettekit';
import { Button } from '@/components/shared/Button/Button';
import styles from './RunFrame.module.scss';

interface RunFrameProps {
  frameRef: RefObject<HTMLIFrameElement | null>;
  /** 바뀌면 iframe을 새로 만든다 */
  frameKey: number;
  onLoad: () => void;
  status: RunnerStatus;
  onReload: () => void;
  device: PreviewDevice;
}

/**
 * 실행용 페이지 iframe (ADR 0010, .claude/rules/security.md "실행형 프리뷰").
 * allow-scripts만 주고 allow-same-origin을 주지 않아 opaque origin에서 돈다.
 * 그래야 실행 코드가 API 키 저장소와 앱 화면에 닿지 못한다. 다른 sandbox 권한을 더하지 않는다.
 */
export function RunFrame({ frameRef, frameKey, onLoad, status, onReload, device }: RunFrameProps) {
  return (
    <div className={styles.stage} data-device={device}>
      <iframe
        key={frameKey}
        ref={frameRef}
        className={styles.frame}
        src={RUNNER_PAGE_PATH}
        sandbox="allow-scripts"
        title="프리뷰 화면"
        onLoad={onLoad}
      />
      {status === 'failed' && (
        <div className={styles.failed} role="alert">
          <p>실행용 페이지를 불러오지 못했습니다.</p>
          <Button size="sm" onClick={onReload}>
            다시 불러오기
          </Button>
        </div>
      )}
    </div>
  );
}
