import { useState } from 'react';

import preview from '../../../.storybook/preview';
import { CATEGORY_LABELS, DESIGN_CATEGORIES } from '../../core/categories';
import type { DesignCategory } from '../../types/palettekit';
import { Select } from './Select';

function CategorySelect() {
  const [value, setValue] = useState<DesignCategory>('landing');
  return (
    <Select
      label="디자인 카테고리"
      options={DESIGN_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
      value={value}
      onChange={setValue}
    />
  );
}

const meta = preview.meta({
  title: 'Components/Select',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const Categories = meta.story({ render: () => <CategorySelect /> });
