// 실행용 페이지·프리뷰 새 탭에서 받는 메시지 검증 (#39). 받은 값은 모두 신뢰하지 않는 입력이다.
import { z } from 'zod';

import {
  CONSOLE_LEVELS,
  RUN_ISSUE_KINDS,
  RUN_MESSAGE,
  RUN_TEXT_MAX,
  type RunRequest,
} from './runProtocol';
import { WORKSPACE_LIMITS } from './workspace';

const PATH_MAX = 1024;
const LIST_MAX = 500;

const runId = z.number().int().nonnegative();
const text = z.string().max(RUN_TEXT_MAX);

/** 실행용 페이지 → 앱 */
export const runnerMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal(RUN_MESSAGE.ready) }),
  z.object({
    type: z.literal(RUN_MESSAGE.report),
    runId,
    mode: z.enum(['render', 'styles']),
    needsBuild: z.array(z.string().max(PATH_MAX)).max(LIST_MAX),
    issues: z
      .array(
        z.object({
          kind: z.enum(RUN_ISSUE_KINDS),
          ref: text,
          from: z.string().max(PATH_MAX),
        }),
      )
      .max(LIST_MAX),
  }),
  z.object({ type: z.literal(RUN_MESSAGE.console), runId, level: z.enum(CONSOLE_LEVELS), text }),
  z.object({ type: z.literal(RUN_MESSAGE.error), runId, message: text }),
  z.object({ type: z.literal(RUN_MESSAGE.navigate), runId, href: text }),
]);

export type RunnerMessage = z.infer<typeof runnerMessageSchema>;
export type RunReport = Extract<RunnerMessage, { type: typeof RUN_MESSAGE.report }>;

/** 작업 공간 전체 용량(UTF-16 바이트)을 넘지 않는 글자 수 */
const CONTENT_MAX = WORKSPACE_LIMITS.maxTotalBytes / 2;

const runRequestSchema: z.ZodType<RunRequest> = z.object({
  type: z.literal(RUN_MESSAGE.run),
  runId,
  entry: z.string().max(PATH_MAX),
  files: z
    .array(
      z.object({
        path: z.string().max(PATH_MAX),
        kind: z.enum(['text', 'image']),
        content: z.string().max(CONTENT_MAX),
      }),
    )
    .max(WORKSPACE_LIMITS.maxFiles),
  force: z.boolean(),
});

/** 작업 공간 탭 ↔ 프리뷰 새 탭 (BroadcastChannel). 새 탭이 인사하면 지금 실행 요청을 보낸다 */
export const previewChannelSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hello') }),
  z.object({ type: z.literal('run'), request: runRequestSchema }),
]);

export type PreviewChannelMessage = z.infer<typeof previewChannelSchema>;

export const PREVIEW_CHANNEL_NAME = 'palettekit-preview';
