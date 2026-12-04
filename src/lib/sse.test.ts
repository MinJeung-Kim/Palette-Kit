import { describe, expect, it } from 'vitest';

import { createSseParser, type SseEvent } from './sse';

function parseChunks(chunks: string[]): SseEvent[] {
  const events: SseEvent[] = [];
  const parser = createSseParser((event) => events.push(event));
  chunks.forEach((chunk) => parser.push(chunk));
  parser.end();
  return events;
}

describe('createSseParser', () => {
  it('빈 줄로 끝난 이벤트마다 이벤트 이름과 data를 내보낸다', () => {
    expect(
      parseChunks(['event: message_start\ndata: {"a":1}\n\nevent: ping\ndata: {}\n\n']),
    ).toEqual([
      { event: 'message_start', data: '{"a":1}' },
      { event: 'ping', data: '{}' },
    ]);
  });

  it('청크가 줄 중간에서 끊겨도 이어 붙여 읽는다', () => {
    expect(parseChunks(['da', 'ta: {"te', 'xt":"안녕"}\n', '\nda', 'ta: [DONE]\n\n'])).toEqual([
      { event: null, data: '{"text":"안녕"}' },
      { event: null, data: '[DONE]' },
    ]);
  });

  it('CRLF·CR 줄바꿈을 받는다', () => {
    expect(parseChunks(['data: a\r\n\r\ndata: b\r\r'])).toEqual([
      { event: null, data: 'a' },
      { event: null, data: 'b' },
    ]);
  });

  it('CRLF가 두 청크로 나뉘어도 줄바꿈 한 번으로 읽어 이벤트를 쪼개지 않는다', () => {
    expect(parseChunks(['data: 첫 줄\r', '\ndata: 둘째 줄\r\n\r\n'])).toEqual([
      { event: null, data: '첫 줄\n둘째 줄' },
    ]);
  });

  it('여러 data 줄은 줄바꿈으로 잇고, 주석 줄과 data 없는 이벤트는 무시한다', () => {
    expect(parseChunks([': keep-alive\n\nevent: ping\n\ndata: 첫 줄\ndata:둘째 줄\n\n'])).toEqual([
      { event: null, data: '첫 줄\n둘째 줄' },
    ]);
  });

  it('빈 줄 없이 스트림이 끝나도 마지막 이벤트를 내보낸다', () => {
    expect(parseChunks(['data: {"done":true}'])).toEqual([{ event: null, data: '{"done":true}' }]);
  });
});
