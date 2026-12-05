import { useState } from 'react';

import type { ConnectionTestResult } from '@/hooks/useApiKey';
import { Button } from '@/components/shared/Button/Button';
import { CONNECTION_MESSAGES } from './connectionMessages';
import styles from './ConnectionTest.module.scss';
import { Icon } from '@/components/shared/Icon/Icon';

interface ConnectionTestProps {
  /** 지금 입력한 공급사·모델·키로 연결을 확인한다 */
  onTest: () => Promise<ConnectionTestResult>;
}

/**
 * 키 설정 창의 [연결 테스트]. 모델 조회 API를 호출하므로 토큰 비용이 들지 않는다.
 * 입력이 바뀌면 부모가 key를 바꿔 이전 결과를 지운다.
 */
export function ConnectionTest({ onTest }: ConnectionTestProps) {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<ConnectionTestResult | null>(null);
  const message = result ? CONNECTION_MESSAGES[result] : null;

  const handleTest = async () => {
    setTesting(true);
    setResult(null);
    setResult(await onTest());
    setTesting(false);
  };

  return (
    <div className={styles.test}>
      <Button className={styles.button} busy={testing} onClick={() => void handleTest()}>
        {testing ? '확인 중…' : '연결 테스트'}
      </Button>
      {message && (
        <p className={message.ok ? styles.ok : styles.fail} role={message.ok ? 'status' : 'alert'}>
          <Icon name={message.ok ? 'check' : 'close'} size={14} /> {message.text}
        </p>
      )}
    </div>
  );
}
