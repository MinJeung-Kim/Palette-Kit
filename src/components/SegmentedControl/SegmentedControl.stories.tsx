import { useState } from 'react';

import preview from '../../../.storybook/preview';
import { CATEGORY_LABELS, DESIGN_CATEGORIES } from '../../core/categories';
import type { DesignCategory } from '../../types/palettekit';
import { SegmentedControl } from './SegmentedControl';

function CategoryTabs({ size }: { size: 'sm' | 'md' }) {
  const [value, setValue] = useState<DesignCategory>('landing');
  return (
    <SegmentedControl
      label="디자인 카테고리"
      options={DESIGN_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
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
  title: 'Components/SegmentedControl',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const Categories = meta.story({ render: () => <CategoryTabs size="md" /> });

export const Small = meta.story({ render: () => <CategoryTabs size="sm" /> });

export const WithDisabledOption = meta.story({ render: () => <ModeWithDisabled /> });
