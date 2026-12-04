import { useState } from 'react';

import preview from '../../../.storybook/preview';
import { TextInput } from './TextInput';

function Controlled({ mono = false, invalid = false }: { mono?: boolean; invalid?: boolean }) {
  const [value, setValue] = useState(mono ? '#3B82F6' : '');
  return (
    <TextInput
      aria-label="예시 입력란"
      mono={mono}
      invalid={invalid}
      placeholder="값을 입력하세요"
      value={value}
      onChange={setValue}
    />
  );
}

function PasswordInput() {
  const [value, setValue] = useState('');
  return (
    <TextInput
      aria-label="API 키"
      type="password"
      mono
      autoComplete="off"
      placeholder="키를 붙여 넣으세요"
      value={value}
      onChange={setValue}
    />
  );
}

const meta = preview.meta({
  title: 'Components/TextInput',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const Default = meta.story({ render: () => <Controlled /> });

export const Mono = meta.story({ render: () => <Controlled mono /> });

export const Invalid = meta.story({ render: () => <Controlled mono invalid /> });

export const Password = meta.story({ render: () => <PasswordInput /> });
