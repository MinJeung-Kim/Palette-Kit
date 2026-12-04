import { PROVIDER_LABELS } from '../../core/aiProviders';
import { useApiKey } from '../../hooks/useApiKey';
import { ApiKeyDialog } from '../ApiKeyDialog/ApiKeyDialog';
import { CONNECTION_MESSAGES, connectionBadge } from '../ConnectionTest/connectionMessages';
import styles from './ApiKeyControl.module.scss';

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
        <button type="button" className={styles.button} onClick={openDialog}>
          🔑 API 키 설정
        </button>
      ) : (
        <>
          <button
            type="button"
            className={styles.button}
            aria-label={`API 키 설정 열기 (${PROVIDER_LABELS[status.provider]} ${status.masked})`}
            onClick={openDialog}
          >
            🔑 {PROVIDER_LABELS[status.provider]} ·{' '}
            <span className={styles.masked}>{status.masked}</span>
          </button>
          {savedKeyConnection && (
            <span
              className={
                CONNECTION_MESSAGES[savedKeyConnection].ok ? styles.connected : styles.failed
              }
              title={CONNECTION_MESSAGES[savedKeyConnection].text}
            >
              ● {connectionBadge(savedKeyConnection)}
            </span>
          )}
          <button type="button" className={styles.danger} onClick={() => void clear()}>
            키 즉시 삭제
          </button>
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
