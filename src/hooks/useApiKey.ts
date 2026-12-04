import { useEffect } from 'react';

import type { ConnectionStatus } from '../adapters/aiAdapter';
import { AI_ADAPTERS } from '../adapters/providerAdapters';
import {
  apiKeyVault,
  isValidApiKeyFormat,
  maskApiKey,
  type SaveResult,
  type StoredApiKey,
} from '../core/apiKeyVault';
import { type ApiKeyStatus, useStudioStore } from '../store/useStudioStore';
import type { AIProvider } from '../types/palettekit';

export interface ApiKeyInput {
  provider: AIProvider;
  model: string;
  /** 빈 문자열이면 같은 공급사의 저장된 키를 그대로 쓴다 (모델·보관 방식만 바꿀 때) */
  apiKey: string;
  remember: boolean;
}

export type ApiKeySaveResult = SaveResult | { ok: false; reason: 'missing-key' };

/** 연결 테스트 결과. 키를 보내기 전에 막힌 경우(키 없음·형식 오류)도 함께 나타낸다. */
export type ConnectionTestResult = ConnectionStatus | 'missing-key' | 'invalid-format';

/** 입력한 키가 비어 있으면 같은 공급사의 저장된 키를 쓴다 */
async function resolveApiKey(
  input: Pick<ApiKeyInput, 'provider' | 'apiKey'>,
): Promise<string | null> {
  const typed = input.apiKey.trim();
  if (typed !== '') return typed;
  const saved = await apiKeyVault.load();
  return saved && saved.provider === input.provider ? saved.apiKey : null;
}

function toStatus(stored: StoredApiKey): ApiKeyStatus {
  return {
    provider: stored.provider,
    model: stored.model,
    masked: maskApiKey(stored.apiKey),
    remember: stored.remember,
  };
}

/** 작업 공간을 열 때 저장된 키가 있는지 읽어 스토어에 표시 정보만 반영한다 */
export function useLoadSavedApiKey() {
  const setApiKeyStatus = useStudioStore((s) => s.setApiKeyStatus);

  useEffect(() => {
    let active = true;
    void apiKeyVault.load().then((stored) => {
      if (active) setApiKeyStatus(stored ? toStatus(stored) : null);
    });
    return () => {
      active = false;
    };
  }, [setApiKeyStatus]);
}

/** API 키 설정 창과 [키 즉시 삭제]가 쓰는 동작. 키 원문은 저장소로만 넘기고 상태에 남기지 않는다. */
export function useApiKey() {
  const status = useStudioStore((s) => s.apiKey);
  const dialogOpen = useStudioStore((s) => s.keyDialogOpen);
  const connectionCheck = useStudioStore((s) => s.connectionCheck);
  const setApiKeyStatus = useStudioStore((s) => s.setApiKeyStatus);
  const setKeyDialogOpen = useStudioStore((s) => s.setKeyDialogOpen);
  const setConnectionCheck = useStudioStore((s) => s.setConnectionCheck);

  const save = async (input: ApiKeyInput): Promise<ApiKeySaveResult> => {
    const apiKey = await resolveApiKey(input);
    if (apiKey === null) return { ok: false, reason: 'missing-key' };
    const stored: StoredApiKey = { ...input, apiKey };
    const result = await apiKeyVault.save(stored);
    if (result.ok) {
      setApiKeyStatus(toStatus(stored));
      setKeyDialogOpen(false);
    }
    return result;
  };

  /** 선택한 공급사에 키·모델이 동작하는지 묻는다. 결과는 메모리에만 둔다. */
  const testConnection = async (
    input: Pick<ApiKeyInput, 'provider' | 'model' | 'apiKey'>,
  ): Promise<ConnectionTestResult> => {
    const apiKey = await resolveApiKey(input);
    if (apiKey === null) return 'missing-key';
    if (!isValidApiKeyFormat(apiKey)) return 'invalid-format';
    const result = await AI_ADAPTERS[input.provider].checkConnection({
      apiKey,
      model: input.model,
    });
    setConnectionCheck({
      provider: input.provider,
      model: input.model,
      masked: maskApiKey(apiKey),
      status: result,
    });
    return result;
  };

  const clear = async () => {
    await apiKeyVault.clear();
    setApiKeyStatus(null);
    setConnectionCheck(null);
    setKeyDialogOpen(false);
  };

  // 헤더에는 지금 저장된 키·모델로 확인한 결과만 보여 준다
  const savedKeyConnection =
    status !== null &&
    connectionCheck !== null &&
    connectionCheck.provider === status.provider &&
    connectionCheck.model === status.model &&
    connectionCheck.masked === status.masked
      ? connectionCheck.status
      : null;

  return {
    status,
    dialogOpen,
    savedKeyConnection,
    openDialog: () => setKeyDialogOpen(true),
    closeDialog: () => setKeyDialogOpen(false),
    save,
    clear,
    testConnection,
  };
}
