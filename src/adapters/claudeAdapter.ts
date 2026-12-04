// Anthropic Claude 어댑터 (.claude/wiki/integrations.md).
// 브라우저 직접 호출 헤더(anthropic-dangerous-direct-browser-access)는 이 파일에서만 붙인다.
import { requestJson } from '../lib/http';
import { type AIAdapter, classifyConnection, CONNECTION_TIMEOUT_MS } from './aiAdapter';

const API_BASE = 'https://api.anthropic.com/v1';
const ANTHROPIC_VERSION = '2023-06-01';

function claudeHeaders(apiKey: string): Record<string, string> {
  return {
    'x-api-key': apiKey,
    'anthropic-version': ANTHROPIC_VERSION,
    'anthropic-dangerous-direct-browser-access': 'true',
  };
}

export const claudeAdapter: AIAdapter = {
  async checkConnection({ apiKey, model }) {
    const result = await requestJson({
      method: 'GET',
      url: `${API_BASE}/models/${encodeURIComponent(model)}`,
      headers: claudeHeaders(apiKey),
      timeoutMs: CONNECTION_TIMEOUT_MS,
    });
    return classifyConnection(result);
  },
};
