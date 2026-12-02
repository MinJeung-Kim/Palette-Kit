import { useState } from 'react';

import { detectInAppBrowser, IN_APP_BROWSER_LABELS } from '../../lib/inAppBrowser';
import styles from './InAppBrowserBanner.module.scss';

/** 인앱 브라우저로 열었을 때 외부 브라우저 사용을 안내한다. 닫으면 이 탭에서는 다시 띄우지 않는다. */
export function InAppBrowserBanner() {
  const [app] = useState(() => detectInAppBrowser(navigator.userAgent));
  const [dismissed, setDismissed] = useState(false);

  if (!app || dismissed) return null;

  return (
    <div className={styles.banner} role="status">
      <span>
        {IN_APP_BROWSER_LABELS[app]} 앱 안에서 열었습니다. 모든 기능을 쓰려면 Chrome 또는 Edge로
        열어 주세요.
      </span>
      <button type="button" className={styles.close} onClick={() => setDismissed(true)}>
        닫기
      </button>
    </div>
  );
}
