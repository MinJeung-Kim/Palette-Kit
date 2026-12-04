import { useEffect } from 'react';

import { enforceContrast } from '../core/colorEngine';
import { readSharedHash, shareLinkUrl } from '../core/previewState';
import { copyText } from '../lib/clipboard';
import { useStudioStore } from '../store/useStudioStore';
import { usePalette } from './usePalette';

export type SharedLinkOutcome = 'applied' | 'invalid';

/**
 * 페이지를 열 때 주소 해시를 공유 링크로 읽어 팔레트·카테고리를 적용한다.
 * 해시는 신뢰하지 않는 입력이라 검증을 통과한 카테고리·색만 쓰고, 텍스트 색은 다시 보정한다.
 * 읽은 뒤에는 주소에서 해시를 지워 새로고침하면 기본 팔레트로 돌아가게 한다. `hashchange`는 듣지 않는다.
 */
export function useSharedPaletteOnLoad(onOutcome: (outcome: SharedLinkOutcome) => void) {
  const applyPalette = useStudioStore((s) => s.applyPalette);

  useEffect(() => {
    const result = readSharedHash(window.location.hash);
    if (result.kind === 'none') return;
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    if (result.kind === 'invalid') {
      onOutcome('invalid');
      return;
    }
    applyPalette(
      {
        source: 'shared',
        label: null,
        candidateKey: null,
        palette: enforceContrast(result.state.palette),
      },
      result.state.category,
    );
    onOutcome('applied');
  }, [applyPalette, onOutcome]);
}

/** 지금 카테고리와 팔레트 7색만 담은 공유 링크를 클립보드에 복사한다. 복사했으면 true */
export function useCopyShareLink(): () => Promise<boolean> {
  const palette = usePalette();
  const category = useStudioStore((s) => s.category);
  return () =>
    copyText(
      shareLinkUrl(window.location.origin, window.location.pathname, { category, palette }),
    );
}
