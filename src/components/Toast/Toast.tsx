import clsx from 'clsx';

import styles from './Toast.module.scss';

interface ToastProps {
  /** 보여 줄 안내. null이면 숨긴다 */
  message: string | null;
}

/**
 * 화면 오른쪽 아래에 잠깐 뜨는 안내.
 * 읽기 프로그램이 새 문구를 읽도록 status 영역은 늘 두고 문구만 바꾼다.
 */
export function Toast({ message }: ToastProps) {
  return (
    <div className={clsx(styles.toast, message && styles.visible)} role="status">
      {message}
    </div>
  );
}
