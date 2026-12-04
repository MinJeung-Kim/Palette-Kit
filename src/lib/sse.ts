// Server-Sent Events 텍스트 파서 (HTML Living Standard의 이벤트 스트림 해석 규칙 중 필요한 부분).
// 네트워크 청크는 줄 중간에서 끊길 수 있으므로 남은 조각을 다음 청크와 이어 붙인다.

export interface SseEvent {
  /** `event:` 필드. 없으면 null */
  event: string | null;
  /** `data:` 줄들을 줄바꿈으로 이은 값 */
  data: string;
}

export interface SseParser {
  /** 받은 텍스트 조각을 넣는다. 완성된 이벤트마다 onEvent를 부른다. */
  push(chunk: string): void;
  /** 스트림 끝. 빈 줄 없이 끝난 마지막 이벤트도 내보낸다. */
  end(): void;
}

const LINE_BREAK = /\r\n|\r|\n/;
const FIELD_SEPARATOR = ':';

export function createSseParser(onEvent: (event: SseEvent) => void): SseParser {
  let buffer = '';
  let eventName: string | null = null;
  let dataLines: string[] = [];

  const dispatch = () => {
    if (dataLines.length > 0) onEvent({ event: eventName, data: dataLines.join('\n') });
    eventName = null;
    dataLines = [];
  };

  const readLine = (line: string) => {
    if (line === '') {
      dispatch();
      return;
    }
    // 콜론으로 시작하는 줄은 주석(연결 유지용)이다
    if (line.startsWith(FIELD_SEPARATOR)) return;
    const separator = line.indexOf(FIELD_SEPARATOR);
    const field = separator === -1 ? line : line.slice(0, separator);
    const rawValue = separator === -1 ? '' : line.slice(separator + 1);
    const value = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;
    if (field === 'event') eventName = value;
    else if (field === 'data') dataLines.push(value);
  };

  return {
    push(chunk) {
      buffer += chunk;
      const lines = buffer.split(LINE_BREAK);
      // 마지막 조각은 줄이 끝나지 않았을 수 있으므로 남겨 둔다.
      // 단, \r로 끝난 조각은 다음 청크의 \n과 짝일 수 있어 함께 남긴다.
      buffer = lines.pop() ?? '';
      if (chunk.endsWith('\r') && lines.length > 0) {
        buffer = `${lines.pop() ?? ''}\r${buffer}`;
      }
      lines.forEach(readLine);
    },
    end() {
      if (buffer !== '') readLine(buffer.replace(/\r$/, ''));
      buffer = '';
      dispatch();
    },
  };
}
