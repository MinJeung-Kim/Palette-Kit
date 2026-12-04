import { generateHarmonyPalette } from '../core/colorEngine';
import { type StudioStore, useStudioStore } from '../store/useStudioStore';
import type { ColorPalette } from '../types/palettekit';

/** AI 후보·공유 링크로 적용한 팔레트가 있으면 그것을, 없으면 기준색·조화 규칙에서 계산한 값 */
export function paletteOf(
  state: Pick<StudioStore, 'baseColor' | 'harmonyRule' | 'appliedPalette'>,
): ColorPalette {
  return state.appliedPalette
    ? state.appliedPalette.palette
    : generateHarmonyPalette(state.baseColor, state.harmonyRule);
}

/** 현재 팔레트. 계산한 팔레트는 파생 값이라 저장하지 않는다. */
export function usePalette(): ColorPalette {
  const baseColor = useStudioStore((s) => s.baseColor);
  const harmonyRule = useStudioStore((s) => s.harmonyRule);
  const appliedPalette = useStudioStore((s) => s.appliedPalette);
  return paletteOf({ baseColor, harmonyRule, appliedPalette });
}
