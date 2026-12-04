import { useFolderConnection } from '@/hooks/useFolderConnection';
import { Button } from '@/components/shared/Button/Button';
import styles from './FolderConnection.module.scss';

/** 사이드바 하단의 로컬 폴더 연결 상태. 연결하면 폴더명(경로 아님)과 연결 해제 버튼을 보여 준다. */
export function FolderConnection() {
  const { folderName, busy, connect, disconnect } = useFolderConnection();

  if (folderName === null) {
    return (
      <Button tone="owl" size="sm" className={styles.connect} busy={busy} onClick={connect}>
        📂 {busy ? '연결 중…' : '로컬 폴더 연결'}
      </Button>
    );
  }

  return (
    <span className={styles.connected}>
      <span className={styles.name} title="연결한 폴더">
        📂 {folderName}
      </span>
      <Button tone="owl" size="sm" onClick={disconnect}>
        연결 해제
      </Button>
    </span>
  );
}
