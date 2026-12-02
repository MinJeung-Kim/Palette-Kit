// localStorage 래퍼. 화면 설정처럼 개인정보가 아닌 값만 저장한다 (.claude/rules/privacy.md 저장 예외).
// 저장값은 신뢰하지 않고 zod 스키마로 검증한 뒤 쓴다.
import type { z } from 'zod';

export function readJson<T>(key: string, schema: z.ZodType<T>): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    // 저장소 접근이 막혔거나(시크릿 모드 등) JSON이 깨진 경우: 저장값 없이 동작한다
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장소를 쓸 수 없는 환경에서는 기억하지 않는다
  }
}
