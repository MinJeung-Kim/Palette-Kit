// AI 채팅 응답 검증 (docs/architecture/api.md "AI 채팅 응답", .claude/rules/security.md "AI 응답 처리").
// AI 응답은 신뢰하지 않는 입력이다. 안전 JSON 추출 → zod 검증을 통과한 값만 쓴다.
// 부가 항목(참고 배색·레퍼런스·꼭 쓸 색)은 잘못된 것만 버리고, 팔레트가 잘못된 후보는 그 후보만 버린다.
import { z } from 'zod';

import { isHexColor } from '../lib/hex';
import type { DesignCategory, HexColor } from '../types/palettekit';
import { extractJsonObject } from './aiAdapter';

/** 화면에 그릴 AI 텍스트 길이 상한. 넘으면 자른다. */
export const CHAT_TEXT_LIMITS = {
  message: 600,
  name: 40,
  summary: 120,
  rationale: 800,
  subject: 100,
  listItem: 40,
  sourceFile: 80,
  sourceLabel: 80,
  referenceName: 60,
  referenceUrl: 300,
  referenceQuery: 120,
  referenceReason: 300,
  candidateId: 16,
} as const;

/** 응답 안 목록의 최대 개수 */
export const CHAT_LIST_LIMITS = {
  candidates: 3,
  sources: 3,
  references: 3,
  moods: 5,
  avoid: 5,
  mustUse: 7,
} as const;

// adapters는 core에 의존하지 않으므로 카테고리 목록을 타입으로 묶어 둔다
const CATEGORY_VALUES = [
  'landing',
  'dashboard',
  'poster',
  'mobile',
] as const satisfies readonly DesignCategory[];

/** 앞뒤 공백을 지우고 비어 있지 않은 문자열을 상한까지 자른다 */
function clippedText(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .transform((value) => value.slice(0, max));
}

/** 소문자 HEX도 받아 `#RRGGBB` 대문자로 정규화한다 */
const hexSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(z.custom<HexColor>(isHexColor, 'HEX 형식(#RRGGBB)이 아닙니다'));

/** 항목마다 검증해 통과한 것만 최대 max개 남긴다. 배열이 아니면 빈 배열. */
function lenientList<T extends z.ZodType>(item: T, max: number) {
  return z
    .unknown()
    .transform((value) =>
      (Array.isArray(value) ? value : [])
        .flatMap((entry: unknown) => {
          const parsed = item.safeParse(entry);
          return parsed.success ? [parsed.data] : [];
        })
        .slice(0, max),
    );
}

const paletteSchema = z.object({
  primary: hexSchema,
  secondary: hexSchema,
  accent: hexSchema,
  background: hexSchema,
  surface: hexSchema,
  textPrimary: hexSchema,
  textMuted: hexSchema,
});

const sourceSchema = z.object({
  file: clippedText(CHAT_TEXT_LIMITS.sourceFile),
  label: clippedText(CHAT_TEXT_LIMITS.sourceLabel),
});

const referenceSchema = z.object({
  name: clippedText(CHAT_TEXT_LIMITS.referenceName),
  url: z.string().trim().max(CHAT_TEXT_LIMITS.referenceUrl),
  query: clippedText(CHAT_TEXT_LIMITS.referenceQuery),
  reason: clippedText(CHAT_TEXT_LIMITS.referenceReason),
});

const candidateSchema = z.object({
  id: clippedText(CHAT_TEXT_LIMITS.candidateId),
  name: clippedText(CHAT_TEXT_LIMITS.name),
  summary: clippedText(CHAT_TEXT_LIMITS.summary),
  palette: paletteSchema,
  rationale: clippedText(CHAT_TEXT_LIMITS.rationale),
  sources: lenientList(sourceSchema, CHAT_LIST_LIMITS.sources),
  references: lenientList(referenceSchema, CHAT_LIST_LIMITS.references),
});

/** 요구 정리는 부가 정보라 잘못된 필드는 비운 값으로 바꾼다 */
const briefSchema = z
  .object({
    category: z.enum(CATEGORY_VALUES).nullable().catch(null),
    subject: clippedText(CHAT_TEXT_LIMITS.subject).nullable().catch(null),
    moods: lenientList(clippedText(CHAT_TEXT_LIMITS.listItem), CHAT_LIST_LIMITS.moods),
    mustUse: lenientList(hexSchema, CHAT_LIST_LIMITS.mustUse),
    avoid: lenientList(clippedText(CHAT_TEXT_LIMITS.listItem), CHAT_LIST_LIMITS.avoid),
  })
  .catch(() => ({ category: null, subject: null, moods: [], mustUse: [], avoid: [] }));

/** 같은 id의 후보는 처음 것만 남긴다 */
function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

const chatReplySchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('question'),
    message: clippedText(CHAT_TEXT_LIMITS.message),
    brief: briefSchema,
  }),
  z.object({
    type: z.literal('recommendation'),
    message: clippedText(CHAT_TEXT_LIMITS.message),
    brief: briefSchema,
    candidates: lenientList(candidateSchema, Number.POSITIVE_INFINITY)
      .transform((candidates) => uniqueById(candidates).slice(0, CHAT_LIST_LIMITS.candidates))
      .refine((candidates) => candidates.length > 0, '유효한 후보가 없습니다'),
  }),
]);

export type ChatReply = z.infer<typeof chatReplySchema>;
export type DesignBrief = ChatReply['brief'];
export type PaletteCandidate = Extract<ChatReply, { type: 'recommendation' }>['candidates'][number];

/**
 * parse-failed: 응답에서 JSON 객체를 찾지 못함 (코드 펜스만 있거나 잘린 JSON)
 * invalid-response: JSON은 있지만 형식이 맞지 않거나 유효한 후보가 없음
 */
export type ChatReplyResult =
  | { ok: true; reply: ChatReply }
  | { ok: false; error: 'parse-failed' | 'invalid-response' };

export function parseChatReply(text: string): ChatReplyResult {
  const json = extractJsonObject(text);
  if (json === undefined) return { ok: false, error: 'parse-failed' };
  const parsed = chatReplySchema.safeParse(json);
  return parsed.success ? { ok: true, reply: parsed.data } : { ok: false, error: 'invalid-response' };
}
