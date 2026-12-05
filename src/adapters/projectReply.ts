// 프로젝트 생성 AI 응답 검증 (docs/architecture/api.md "프로젝트 생성", #31).
// AI 응답은 신뢰하지 않는 입력이다. 안전 JSON 추출 → zod 검증을 통과한 값만 쓴다.
// 경로·import 허용 범위는 core/aiProjectFiles가 따로 검사한다 (이 모듈은 형식만 본다).
import { z } from 'zod';

import { extractJsonObject } from './aiAdapter';

/** 응답 크기 상한 */
export const PROJECT_REPLY_LIMITS = {
  rationale: 1_000,
  minFiles: 1,
  maxFiles: 6,
  path: 200,
  content: 60_000,
} as const;

const fileSchema = z.object({
  path: z.string().trim().min(1).max(PROJECT_REPLY_LIMITS.path),
  content: z.string().max(PROJECT_REPLY_LIMITS.content),
});

const projectReplySchema = z.object({
  // 프로젝트 이름은 쓰지 않는다 (ZIP 이름은 palettekit-starter 고정). 있어도 없어도 된다.
  projectName: z.string().optional(),
  rationale: z
    .string()
    .trim()
    .transform((value) => value.slice(0, PROJECT_REPLY_LIMITS.rationale)),
  files: z.array(fileSchema).min(PROJECT_REPLY_LIMITS.minFiles).max(PROJECT_REPLY_LIMITS.maxFiles),
});

export type ProjectReply = Omit<z.infer<typeof projectReplySchema>, 'projectName'>;

/**
 * parse-failed: 응답에서 JSON 객체를 찾지 못함 (코드 펜스만 있거나 잘린 JSON)
 * invalid-response: JSON은 있지만 형식이 맞지 않음
 */
export type ProjectReplyResult =
  { ok: true; reply: ProjectReply } | { ok: false; error: 'parse-failed' | 'invalid-response' };

export function parseProjectReply(text: string): ProjectReplyResult {
  const json = extractJsonObject(text);
  if (json === undefined) return { ok: false, error: 'parse-failed' };
  const parsed = projectReplySchema.safeParse(json);
  if (!parsed.success) return { ok: false, error: 'invalid-response' };
  const { rationale, files } = parsed.data;
  return { ok: true, reply: { rationale, files } };
}
