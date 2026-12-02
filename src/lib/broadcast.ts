// BroadcastChannel 래퍼. 같은 출처의 탭끼리만 통신하고, 받은 메시지는 스키마로 검증한 뒤 넘긴다.
import type { z } from 'zod';

export interface TypedChannel<T> {
  post(message: T): void;
  /** 검증을 통과한 메시지만 handler로 받는다. 해제 함수를 돌려준다. */
  subscribe(handler: (message: T) => void): () => void;
  close(): void;
}

export function isChannelSupported(): boolean {
  return typeof BroadcastChannel === 'function';
}

/** BroadcastChannel을 지원하지 않는 브라우저면 null */
export function openChannel<T>(name: string, schema: z.ZodType<T>): TypedChannel<T> | null {
  if (!isChannelSupported()) return null;
  const channel = new BroadcastChannel(name);

  return {
    post(message) {
      channel.postMessage(message);
    },
    subscribe(handler) {
      const listener = (event: MessageEvent<unknown>) => {
        const parsed = schema.safeParse(event.data);
        if (parsed.success) handler(parsed.data);
      };
      channel.addEventListener('message', listener);
      return () => channel.removeEventListener('message', listener);
    },
    close() {
      channel.close();
    },
  };
}
