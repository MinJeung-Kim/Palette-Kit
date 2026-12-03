// AI 공급사와 고를 수 있는 모델 목록 (.claude/wiki/integrations.md).
// 모델 ID는 각 공급사 공식 문서에서 확인한 값만 쓴다. 기본값은 공급사별 중간급 모델이다 (docs/architecture/api.md).
import type { AIProvider } from '../types/palettekit';

export interface AIModelOption {
  id: string;
  label: string;
}

export const AI_PROVIDERS = [
  'anthropic',
  'openai',
  'gemini',
] as const satisfies readonly AIProvider[];

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  anthropic: 'Claude',
  openai: 'OpenAI',
  gemini: 'Gemini',
};

/** 목록의 첫 모델이 기본값이다 */
export const AI_MODELS: Record<AIProvider, readonly [AIModelOption, ...AIModelOption[]]> = {
  anthropic: [
    { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (기본)' },
    { id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
  ],
  openai: [
    { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol (기본)' },
    { id: 'gpt-6.2-astra', label: 'GPT-6.2 Astra' },
    { id: 'gpt-6-luna', label: 'GPT-6 Luna' },
  ],
  gemini: [
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (기본)' },
    { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite' },
  ],
};

export function defaultModelOf(provider: AIProvider): string {
  return AI_MODELS[provider][0].id;
}

/** 저장값·입력값의 모델이 그 공급사 목록에 있는지 확인한다 */
export function isModelOf(provider: AIProvider, model: string): boolean {
  return AI_MODELS[provider].some((option) => option.id === model);
}
