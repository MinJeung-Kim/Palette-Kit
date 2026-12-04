import { useState } from 'react';

import preview from '../../../.storybook/preview';
import { Button, type ButtonSize, type ButtonTone } from './Button';
import styles from './Button.stories.module.scss';

const BUSY_DEMO_MS = 1500;

function Variants({ tone, size }: { tone: ButtonTone; size: ButtonSize }) {
  return (
    <div className={styles[tone]}>
      <Button tone={tone} size={size} variant="primary">
        저장
      </Button>
      <Button tone={tone} size={size}>
        연결 테스트
      </Button>
      <Button tone={tone} size={size} variant="outline">
        취소
      </Button>
      <Button tone={tone} size={size} variant="danger">
        키 즉시 삭제
      </Button>
      <Button tone={tone} size={size} disabled>
        비활성
      </Button>
    </div>
  );
}

function BusyDemo() {
  const [busy, setBusy] = useState(false);
  const run = () => {
    setBusy(true);
    window.setTimeout(() => setBusy(false), BUSY_DEMO_MS);
  };
  return (
    <div className={styles.studio}>
      <Button busy={busy} onClick={run}>
        {busy ? '확인 중…' : '연결 테스트'}
      </Button>
    </div>
  );
}

const meta = preview.meta({
  title: 'Components/Button',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const Studio = meta.story({ render: () => <Variants tone="studio" size="md" /> });

export const StudioSmall = meta.story({ render: () => <Variants tone="studio" size="sm" /> });

export const NightOwl = meta.story({ render: () => <Variants tone="owl" size="sm" /> });

export const Busy = meta.story({ render: () => <BusyDemo /> });
