// 공급사별 어댑터 선택. 호출하는 쪽은 공급사 종류만 알고 엔드포인트·헤더는 모른다.
import type { AIProvider } from '../types/palettekit';
import type { AIAdapter } from './aiAdapter';
import { claudeAdapter } from './claudeAdapter';
import { geminiAdapter } from './geminiAdapter';
import { openaiAdapter } from './openaiAdapter';

export const AI_ADAPTERS: Record<AIProvider, AIAdapter> = {
  anthropic: claudeAdapter,
  openai: openaiAdapter,
  gemini: geminiAdapter,
};
