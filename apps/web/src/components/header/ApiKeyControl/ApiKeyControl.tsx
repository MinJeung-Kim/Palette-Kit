import { PROVIDER_LABELS } from '@/core/aiProviders';
import { useApiKey } from '@/hooks/useApiKey';
import { ApiKeyDialog } from '@/components/header/ApiKeyDialog/ApiKeyDialog';
import { Button } from '@/components/shared/Button/Button';
import {
  CONNECTION_MESSAGES,
  connectionBadge,
} from '@/components/header/ConnectionTest/connectionMessages';
import styles from './ApiKeyControl.module.scss';
import { Icon } from '@/components/shared/Icon/Icon';

/**
 * 헤더의 API 키 상태. 키가 저장돼 있는 동안 [키 즉시 삭제]를 늘 보여 준다 (.claude/rules/security.md).
 * 키는 마스킹한 값만 표시한다.
 */
export function ApiKeyControl() {
  const {
    status,
    dialogOpen,
    savedKeyConnection,
    openDialog,
    closeDialog,
    save,
    clear,
    testConnection,
  } = useApiKey();

  return (
    <div className={styles.control}>
      {status === null ? (
        <Button size="sm" onClick={openDialog}>
          <Icon name="key" />
          API 키 설정
        </Button>
      ) : (
        <>
          <Button
            size="sm"
            aria-label={`API 키 설정 열기 (${PROVIDER_LABELS[status.provider]} ${status.masked})`}
            onClick={openDialog}
          >
            <Icon name="key" />
            {PROVIDER_LABELS[status.provider]} ·{' '}
            <span className={styles.masked}>{status.masked}</span>
          </Button>
          {savedKeyConnection && (
            <span
              className={
                CONNECTION_MESSAGES[savedKeyConnection].ok ? styles.connected : styles.failed
              }
              title={CONNECTION_MESSAGES[savedKeyConnection].text}
            >
              <Icon name="dot" size={12} /> {connectionBadge(savedKeyConnection)}
            </span>
          )}
          <Button variant="danger" size="sm" onClick={() => void clear()}>
            키 즉시 삭제
          </Button>
        </>
      )}
      {dialogOpen && (
        <ApiKeyDialog
          status={status}
          onSave={save}
          onTestConnection={testConnection}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
