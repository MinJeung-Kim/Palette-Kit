import { useState } from 'react';

import preview from '#.storybook/preview';
import { SegmentedControl } from './SegmentedControl';

// 공용 컴포넌트 스토리는 도메인 데이터 없이 예시 값만 쓴다
const SAMPLE_OPTIONS = [
  { value: 'landing', label: '랜딩페이지' },
  { value: 'dashboard', label: '대시보드' },
  { value: 'poster', label: '포스터' },
  { value: 'mobile', label: '모바일 앱' },
] as const;

type SampleValue = (typeof SAMPLE_OPTIONS)[number]['value'];

function CategoryTabs({ size }: { size: 'sm' | 'md' }) {
  const [value, setValue] = useState<SampleValue>('landing');
  return (
    <SegmentedControl
      label="예시 선택"
      options={SAMPLE_OPTIONS}
      value={value}
      onChange={setValue}
      size={size}
    />
  );
}

function ModeWithDisabled() {
  const [value, setValue] = useState<'harmony' | 'ai'>('harmony');
  return (
    <SegmentedControl
      label="생성 모드"
      options={[
        { value: 'harmony', label: '색채학 조화' },
        { value: 'ai', label: 'AI + Wiki', disabled: true, hint: 'API 키가 필요합니다' },
      ]}
      value={value}
      onChange={setValue}
    />
  );
}

const meta = preview.meta({
  title: 'Shared/SegmentedControl',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const Categories = meta.story({ render: () => <CategoryTabs size="md" /> });

export const Small = meta.story({ render: () => <CategoryTabs size="sm" /> });

export const WithDisabledOption = meta.story({ render: () => <ModeWithDisabled /> });
