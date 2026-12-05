// 프리뷰 새 탭 동기화 (#39, .claude/rules/security.md "프리뷰 새 탭").
// 작업 공간 탭이 만든 실행 요청(작업 공간 파일)을 같은 출처 BroadcastChannel로만 넘긴다.
// 주소·브라우저 저장소에는 넣지 않고, 받은 메시지는 lib/broadcast가 스키마로 검증한 뒤 넘긴다.
import { useEffect, useRef, useState } from 'react';

import { RUN_MESSAGE, type RunRequest } from '@/core/runProtocol';
import {
  PREVIEW_CHANNEL_NAME,
  type PreviewChannelMessage,
  previewChannelSchema,
} from '@/core/runMessages';
import { isChannelSupported, openChannel, type TypedChannel } from '@/lib/broadcast';

/** 작업 공간 쪽: 실행 요청이 바뀔 때마다 새 탭으로 보내고, 새 탭이 인사(hello)하면 지금 요청을 보낸다 */
export function usePreviewPublisher(request: RunRequest | null): void {
  const channelRef = useRef<TypedChannel<PreviewChannelMessage> | null>(null);
  const latestRef = useRef(request);

  useEffect(() => {
    const channel = openChannel(PREVIEW_CHANNEL_NAME, previewChannelSchema);
    channelRef.current = channel;
    const unsubscribe = channel?.subscribe((message) => {
      const latest = latestRef.current;
      if (message.type === 'hello' && latest) {
        channel.post({ type: 'run', request: { ...latest, force: true } });
      }
    });
    return () => {
      unsubscribe?.();
      channel?.close();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    latestRef.current = request;
    if (request) channelRef.current?.post({ type: 'run', request });
  }, [request]);
}

export type PreviewSyncStatus = 'unsupported' | 'waiting' | 'live';

/** 프리뷰 새 탭 쪽: 작업 공간 탭이 보내는 실행 요청을 따라간다 */
export function usePreviewSubscriber(): { request: RunRequest | null; status: PreviewSyncStatus } {
  const [request, setRequest] = useState<RunRequest | null>(null);
  const [status, setStatus] = useState<PreviewSyncStatus>(() =>
    isChannelSupported() ? 'waiting' : 'unsupported',
  );

  useEffect(() => {
    const channel = openChannel(PREVIEW_CHANNEL_NAME, previewChannelSchema);
    if (!channel) return;
    const unsubscribe = channel.subscribe((message) => {
      if (message.type !== 'run' || message.request.type !== RUN_MESSAGE.run) return;
      setRequest(message.request);
      setStatus('live');
    });
    channel.post({ type: 'hello' });
    return () => {
      unsubscribe();
      channel.close();
    };
  }, []);

  return { request, status };
}
