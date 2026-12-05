import { describe, expect, it } from 'vitest';

import { parseProjectReply, PROJECT_REPLY_LIMITS } from './projectReply';

const FILE = { path: 'src/App.tsx', content: 'export function App() { return null; }' };
const REPLY = {
  projectName: 'cafe-landing',
  rationale: '  Primary 바탕에 Accent CTA를 두었습니다.  ',
  files: [FILE],
};

describe('프로젝트 생성 응답 검증', () => {
  it('코드 펜스와 앞뒤 문장이 있어도 JSON을 꺼내 근거·파일만 돌려준다', () => {
    const text = `생성했습니다.\n\`\`\`json\n${JSON.stringify(REPLY)}\n\`\`\`\n끝`;
    expect(parseProjectReply(text)).toEqual({
      ok: true,
      reply: { rationale: 'Primary 바탕에 Accent CTA를 두었습니다.', files: [FILE] },
    });
  });

  it('근거는 1,000자에서 자르고, 프로젝트 이름이 없어도 된다', () => {
    const result = parseProjectReply(
      JSON.stringify({
        rationale: '가'.repeat(PROJECT_REPLY_LIMITS.rationale + 10),
        files: [FILE],
      }),
    );
    expect(result.ok && result.reply.rationale).toHaveLength(PROJECT_REPLY_LIMITS.rationale);
  });

  it('잘린 JSON이나 JSON이 없는 응답은 parse-failed다', () => {
    expect(parseProjectReply(JSON.stringify(REPLY).slice(0, 40))).toEqual({
      ok: false,
      error: 'parse-failed',
    });
    expect(parseProjectReply('파일을 만들지 못했습니다')).toEqual({
      ok: false,
      error: 'parse-failed',
    });
  });

  it.each([
    ['files 없음', { rationale: '근거' }],
    ['빈 files', { rationale: '근거', files: [] }],
    ['파일이 너무 많음', { rationale: '근거', files: Array.from({ length: 7 }, () => FILE) }],
    ['빈 경로', { rationale: '근거', files: [{ path: ' ', content: '' }] }],
    [
      'content가 문자열이 아님',
      { rationale: '근거', files: [{ path: 'src/App.tsx', content: 1 }] },
    ],
    [
      '파일이 너무 큼',
      { rationale: '근거', files: [{ path: 'src/App.tsx', content: 'x'.repeat(60_001) }] },
    ],
    ['근거 없음', { files: [FILE] }],
  ])('%s이면 invalid-response다', (_label, value) => {
    expect(parseProjectReply(JSON.stringify(value))).toEqual({
      ok: false,
      error: 'invalid-response',
    });
  });
});
