import { useEffect } from 'react';

import { apiKeyVault, maskApiKey, type SaveResult, type StoredApiKey } from '../core/apiKeyVault';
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
  const setApiKeyStatus = useStudioStore((s) => s.setApiKeyStatus);
  const setKeyDialogOpen = useStudioStore((s) => s.setKeyDialogOpen);

  const save = async (input: ApiKeyInput): Promise<ApiKeySaveResult> => {
    let apiKey = input.apiKey.trim();
    if (apiKey === '') {
      const saved = await apiKeyVault.load();
      if (!saved || saved.provider !== input.provider) return { ok: false, reason: 'missing-key' };
      apiKey = saved.apiKey;
    }
    const stored: StoredApiKey = { ...input, apiKey };
    const result = await apiKeyVault.save(stored);
    if (result.ok) {
      setApiKeyStatus(toStatus(stored));
      setKeyDialogOpen(false);
    }
    return result;
  };

  const clear = async () => {
    await apiKeyVault.clear();
    setApiKeyStatus(null);
    setKeyDialogOpen(false);
  };

  return {
    status,
    dialogOpen,
    openDialog: () => setKeyDialogOpen(true),
    closeDialog: () => setKeyDialogOpen(false),
    save,
    clear,
  };
}
