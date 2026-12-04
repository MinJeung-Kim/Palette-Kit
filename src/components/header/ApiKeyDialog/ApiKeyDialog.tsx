import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

import { AI_MODELS, AI_PROVIDERS, defaultModelOf, PROVIDER_LABELS } from '@/core/aiProviders';
import type { ApiKeyInput, ApiKeySaveResult, ConnectionTestResult } from '@/hooks/useApiKey';
import type { ApiKeyStatus } from '@/store/useStudioStore';
import type { AIProvider } from '@/types/palettekit';
import { Button } from '@/components/shared/Button/Button';
import { ConnectionTest } from '@/components/header/ConnectionTest/ConnectionTest';
import { Select } from '@/components/shared/Select/Select';
import { TextInput } from '@/components/shared/TextInput/TextInput';
import styles from './ApiKeyDialog.module.scss';

type SaveFailure = Extract<ApiKeySaveResult, { ok: false }>['reason'];

const ERROR_MESSAGES: Record<SaveFailure, string> = {
  'missing-key': 'API 키를 입력해 주세요.',
  'invalid-key': 'API 키 형식이 올바르지 않습니다. 공백 없이 붙여 넣어 주세요.',
  'invalid-model': '선택한 모델을 쓸 수 없습니다. 목록에서 다시 골라 주세요.',
  'storage-unavailable':
    '이 브라우저에 키를 저장하지 못했습니다. 시크릿 모드나 저장소 차단 설정을 확인해 주세요.',
};

const PROVIDER_OPTIONS = AI_PROVIDERS.map((p) => ({ value: p, label: PROVIDER_LABELS[p] }));

interface ApiKeyDialogProps {
  status: ApiKeyStatus | null;
  onSave: (input: ApiKeyInput) => Promise<ApiKeySaveResult>;
  onTestConnection: (
    input: Pick<ApiKeyInput, 'provider' | 'model' | 'apiKey'>,
  ) => Promise<ConnectionTestResult>;
  onClose: () => void;
}

/**
 * API 키 설정 창. 키 입력값은 저장 직후 비우고, 저장된 키는 마스킹해 보여 준다.
 * 브라우저 <dialog>로 띄우고 Esc 닫기를 브라우저에 맡긴다.
 */
export function ApiKeyDialog({ status, onSave, onTestConnection, onClose }: ApiKeyDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const keyHintId = useId();
  const [provider, setProvider] = useState<AIProvider>(status?.provider ?? 'anthropic');
  const [model, setModel] = useState(status?.model ?? defaultModelOf('anthropic'));
  const [apiKey, setApiKey] = useState('');
  const [remember, setRemember] = useState(status?.remember ?? false);
  const [error, setError] = useState<SaveFailure | null>(null);
  // 공급사·모델·키가 바뀌면 이전 연결 테스트 결과를 지운다
  const [inputVersion, setInputVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const keepsSavedKey = status !== null && status.provider === provider;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // showModal이 없는 환경(구형 브라우저·jsdom)에서는 open 속성으로 연다
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  const changeProvider = (next: AIProvider) => {
    setProvider(next);
    setModel(next === status?.provider ? status.model : defaultModelOf(next));
    setInputVersion((v) => v + 1);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const result = await onSave({ provider, model, apiKey, remember });
    setSaving(false);
    setApiKey('');
    if (!result.ok) setError(result.reason);
  };

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={`${keyHintId}-title`}>
      <form className={styles.form} onSubmit={handleSubmit}>
        <h2 id={`${keyHintId}-title`} className={styles.title}>
          API 키 설정
        </h2>
        <p className={styles.guide}>
          이 앱 전용 키를 새로 만들고, 공급사 콘솔에서 사용 한도를 걸어 두세요. 키는 선택한
          공급사에만 직접 전송되고 다른 서버를 거치지 않습니다.
        </p>

        <div className={styles.row}>
          <span className={styles.label}>AI 공급사</span>
          <Select
            label="AI 공급사"
            options={PROVIDER_OPTIONS}
            value={provider}
            onChange={changeProvider}
          />
        </div>
        <div className={styles.row}>
          <span className={styles.label}>모델</span>
          <Select
            label="모델"
            options={AI_MODELS[provider].map((m) => ({ value: m.id, label: m.label }))}
            value={model}
            onChange={(next) => {
              setModel(next);
              setInputVersion((v) => v + 1);
            }}
          />
        </div>

        <label className={styles.field}>
          <span className={styles.label}>API 키</span>
          <TextInput
            type="password"
            mono
            autoComplete="off"
            spellCheck={false}
            value={apiKey}
            placeholder={keepsSavedKey ? `저장된 키 유지 (${status.masked})` : '키를 붙여 넣으세요'}
            aria-describedby={keyHintId}
            invalid={error === 'invalid-key' || error === 'missing-key'}
            onChange={(next) => {
              setApiKey(next);
              setInputVersion((v) => v + 1);
              setError(null);
            }}
          />
        </label>
        <p id={keyHintId} className={styles.hint}>
          {keepsSavedKey
            ? '비워 두면 저장된 키를 그대로 쓰고 모델·보관 방식만 바꿉니다.'
            : '저장하면 입력란을 비우고, 화면에는 앞뒤 몇 글자만 보여 줍니다.'}
        </p>

        <label className={styles.check}>
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <span>
            내 기기에 키 기억하기
            <small>
              체크하면 이 브라우저에 암호화해 저장합니다. 체크하지 않으면 이 탭을 닫을 때
              지워집니다. 공용 PC에서는 체크하지 마세요.
            </small>
          </span>
        </label>

        <ConnectionTest
          key={inputVersion}
          onTest={() => onTestConnection({ provider, model, apiKey })}
        />

        {error && (
          <p className={styles.error} role="alert">
            {ERROR_MESSAGES[error]}
          </p>
        )}

        <div className={styles.actions}>
          <Button variant="outline" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" variant="primary" busy={saving}>
            저장
          </Button>
        </div>
      </form>
    </dialog>
  );
}
