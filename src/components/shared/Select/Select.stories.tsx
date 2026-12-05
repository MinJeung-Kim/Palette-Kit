import { useState } from 'react';

import preview from '#.storybook/preview';
import { Select } from './Select';

// 공용 컴포넌트 스토리는 도메인 데이터 없이 예시 값만 쓴다
const SAMPLE_OPTIONS = [
  { value: 'landing', label: '랜딩페이지' },
  { value: 'dashboard', label: '대시보드' },
  { value: 'poster', label: '포스터' },
] as const;

type SampleValue = (typeof SAMPLE_OPTIONS)[number]['value'];

function SampleSelect({ size, disabled = false }: { size: 'sm' | 'md'; disabled?: boolean }) {
  const [value, setValue] = useState<SampleValue>('landing');
  return (
    <Select
      label="예시 선택"
      options={SAMPLE_OPTIONS}
      value={value}
      onChange={setValue}
      size={size}
      disabled={disabled}
    />
  );
}

const meta = preview.meta({
  title: 'Shared/Select',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const Default = meta.story({ render: () => <SampleSelect size="md" /> });

export const Small = meta.story({ render: () => <SampleSelect size="sm" /> });

export const Disabled = meta.story({ render: () => <SampleSelect size="md" disabled /> });
