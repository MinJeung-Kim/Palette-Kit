// 컬러 키트 기본 색 42개 (docs/references/color-kit.md §4). 기준색 색상 팝업의 프리셋으로 앱에 내장한다.
import type { HexColor } from '../types/palettekit';

export interface KitColor {
  name: string;
  hex: HexColor;
}

export const KIT_BASE_COLORS: readonly KitColor[] = [
  { name: 'Black', hex: '#1C1C1C' },
  { name: 'Charcoal', hex: '#3A3A3A' },
  { name: 'Grey', hex: '#8E8E8C' },
  { name: 'Light Grey', hex: '#C9C9C6' },
  { name: 'Silver', hex: '#BFC1C2' },
  { name: 'White', hex: '#F5F4F0' },
  { name: 'Ivory', hex: '#F4EFE3' },
  { name: 'Cream', hex: '#F3EAD3' },
  { name: 'Oatmeal', hex: '#E3D9C6' },
  { name: 'Beige', hex: '#D9C9AB' },
  { name: 'Greige', hex: '#B8B0A6' },
  { name: 'Champagne', hex: '#E9D8B4' },
  { name: 'Butter', hex: '#F3E3A3' },
  { name: 'Yellow', hex: '#F4C51A' },
  { name: 'Mustard', hex: '#C9A022' },
  { name: 'Gold', hex: '#B8964B' },
  { name: 'Camel', hex: '#B8895A' },
  { name: 'Cognac', hex: '#9A5B2E' },
  { name: 'Brown', hex: '#4B2F22' },
  { name: 'Rust', hex: '#9C4521' },
  { name: 'Orange', hex: '#E77B2F' },
  { name: 'Coral', hex: '#EE7B66' },
  { name: 'Peach', hex: '#F3C0A2' },
  { name: 'Red', hex: '#C8302B' },
  { name: 'Burgundy', hex: '#6B1F2E' },
  { name: 'Baby Pink', hex: '#F1C7D0' },
  { name: 'Hot Pink', hex: '#E0457C' },
  { name: 'Lavender', hex: '#C5B8DC' },
  { name: 'Sky Blue', hex: '#A9C9E4' },
  { name: 'Slate Blue', hex: '#5E7391' },
  { name: 'Cobalt Blue', hex: '#2449A7' },
  { name: 'Indigo', hex: '#2D3A6F' },
  { name: 'Navy', hex: '#1D2A47' },
  { name: 'Teal', hex: '#1E5E62' },
  { name: 'Mint', hex: '#C3E2D3' },
  { name: 'Sage', hex: '#A9B79C' },
  { name: 'Lime', hex: '#C6D63A' },
  { name: 'Kelly Green', hex: '#2E8B4F' },
  { name: 'Emerald', hex: '#14532D' },
  { name: 'Forest Green', hex: '#2F4A3A' },
  { name: 'Olive', hex: '#6B6C3A' },
  { name: 'Khaki', hex: '#9C9468' },
];

export function findKitColor(hex: HexColor): KitColor | undefined {
  return KIT_BASE_COLORS.find((color) => color.hex === hex);
}
