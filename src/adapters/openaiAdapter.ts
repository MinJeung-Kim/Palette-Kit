// OpenAI 어댑터 (.claude/wiki/integrations.md).
import { requestJson } from '../lib/http';
import { type AIAdapter, classifyConnection, CONNECTION_TIMEOUT_MS } from './aiAdapter';

const API_BASE = 'https://api.openai.com/v1';

export const openaiAdapter: AIAdapter = {
  async checkConnection({ apiKey, model }) {
    const result = await requestJson({
      method: 'GET',
      url: `${API_BASE}/models/${encodeURIComponent(model)}`,
      headers: { Authorization: `Bearer ${apiKey}` },
      timeoutMs: CONNECTION_TIMEOUT_MS,
    });
    return classifyConnection(result);
  },
};
