import { generateHarmonyPalette } from '../core/colorEngine';
import { useStudioStore } from '../store/useStudioStore';
import type { ColorPalette } from '../types/palettekit';

/** 기준색·조화 규칙에서 계산한 현재 팔레트 (파생 값이라 저장하지 않는다) */
export function usePalette(): ColorPalette {
  const baseColor = useStudioStore((s) => s.baseColor);
  const harmonyRule = useStudioStore((s) => s.harmonyRule);
  return generateHarmonyPalette(baseColor, harmonyRule);
}
