import { useState } from 'react';

import preview from '../../../.storybook/preview';
import { Splitter } from './Splitter';
import styles from './Splitter.stories.module.scss';

const DEFAULT_WIDTH = 240;
const MIN = 160;
const MAX = 400;

function ResizableDemo() {
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  return (
    <div className={styles.demo}>
      <div className={styles.panel} style={{ width }}>
        왼쪽 패널 {width}px
      </div>
      <Splitter
        orientation="vertical"
        label="왼쪽 패널 너비 조절"
        size={width}
        min={MIN}
        max={MAX}
        onResize={setWidth}
        onReset={() => setWidth(DEFAULT_WIDTH)}
      />
      <div className={styles.fill}>오른쪽 패널 (←/→, Home/End, 더블클릭으로 초기화)</div>
    </div>
  );
}

const meta = preview.meta({
  title: 'Components/Splitter',
  parameters: { layout: 'fullscreen' },
});

export const Vertical = meta.story({ render: () => <ResizableDemo /> });
