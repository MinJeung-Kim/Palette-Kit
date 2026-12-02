import type { ComponentType } from 'react';

import type { ColorPalette, DesignCategory, PreviewDevice } from '../../types/palettekit';
import styles from './PreviewStage.module.scss';
import { previewVariables } from './previewVariables';
import { DashboardWireframe } from './wireframes/DashboardWireframe';
import { LandingWireframe } from './wireframes/LandingWireframe';
import { MobileWireframe } from './wireframes/MobileWireframe';
import { PosterWireframe } from './wireframes/PosterWireframe';

const WIREFRAMES: Record<DesignCategory, ComponentType> = {
  landing: LandingWireframe,
  dashboard: DashboardWireframe,
  poster: PosterWireframe,
  mobile: MobileWireframe,
};

interface PreviewStageProps {
  palette: ColorPalette;
  category: DesignCategory;
  device: PreviewDevice;
}

/**
 * 앱이 그리는 카테고리 와이어프레임만 보여 준다 (AI 생성 코드는 실행하지 않는다, ADR 0006).
 * 색은 루트의 --pk-* 변수로만 바꾼다. 이 인라인 style은 규칙상 허용된 예외다 (.claude/rules/frontend.md).
 */
export function PreviewStage({ palette, category, device }: PreviewStageProps) {
  const Wireframe = WIREFRAMES[category];
  return (
    <div className={styles.stage} data-device={device}>
      <div
        role="region"
        aria-label="프리뷰 화면"
        className={styles.canvas}
        style={previewVariables(palette)}
      >
        <Wireframe />
      </div>
    </div>
  );
}
