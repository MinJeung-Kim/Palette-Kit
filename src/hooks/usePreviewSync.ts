import { useEffect, useRef, useState } from 'react';

import {
  PREVIEW_CHANNEL_NAME,
  previewMessageSchema,
  type PreviewMessage,
  type PreviewState,
} from '../core/previewState';
import { isChannelSupported, openChannel, type TypedChannel } from '../lib/broadcast';

/**
 * 작업 공간 쪽: 상태가 바뀔 때마다 프리뷰 새 탭으로 보내고, 새 탭이 인사(hello)하면 현재 상태를 보낸다.
 */
export function usePreviewPublisher(state: PreviewState): void {
  const channelRef = useRef<TypedChannel<PreviewMessage> | null>(null);
  const latestRef = useRef(state);

  useEffect(() => {
    const channel = openChannel(PREVIEW_CHANNEL_NAME, previewMessageSchema);
    channelRef.current = channel;
    const unsubscribe = channel?.subscribe((message) => {
      if (message.type === 'hello') channel.post({ type: 'state', state: latestRef.current });
    });
    return () => {
      unsubscribe?.();
      channel?.close();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    latestRef.current = state;
    channelRef.current?.post({ type: 'state', state });
  }, [state]);
}

export type PreviewSyncStatus = 'unsupported' | 'waiting' | 'live';

/**
 * 프리뷰 새 탭 쪽: 주소 해시의 초기 상태로 시작하고, 작업 공간이 보내는 상태를 따라간다.
 * 받은 메시지는 lib/broadcast가 스키마로 검증한 뒤에만 넘긴다.
 */
export function usePreviewSubscriber(initial: PreviewState | null): {
  state: PreviewState | null;
  status: PreviewSyncStatus;
} {
  const [state, setState] = useState(initial);
  const [status, setStatus] = useState<PreviewSyncStatus>(() =>
    isChannelSupported() ? 'waiting' : 'unsupported',
  );

  useEffect(() => {
    const channel = openChannel(PREVIEW_CHANNEL_NAME, previewMessageSchema);
    if (!channel) return;
    const unsubscribe = channel.subscribe((message) => {
      if (message.type !== 'state') return;
      setState(message.state);
      setStatus('live');
    });
    channel.post({ type: 'hello' });
    return () => {
      unsubscribe();
      channel.close();
    };
  }, []);

  return { state, status };
}
