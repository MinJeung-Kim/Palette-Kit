import clsx from 'clsx';
import type { InputHTMLAttributes, Ref } from 'react';

import styles from './TextInput.module.scss';

type NativeInputProps = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  | 'id'
  | 'placeholder'
  | 'autoComplete'
  | 'spellCheck'
  | 'aria-label'
  | 'aria-describedby'
  | 'aria-haspopup'
  | 'aria-expanded'
  | 'onBlur'
  | 'onKeyDown'
  | 'onClick'
>;

interface TextInputProps extends NativeInputProps {
  value: string;
  /** 입력한 문자열을 그대로 넘긴다. 형식 검사는 호출하는 쪽에서 한다 */
  onChange: (value: string) => void;
  /** password는 입력값을 가린다 (API 키 등). email은 모바일 자판·자동 완성을 맞춘다 */
  type?: 'text' | 'password' | 'email';
  size?: 'sm' | 'md';
  /** HEX·키처럼 글자 하나하나가 중요한 값은 고정폭 글꼴로 보여 준다 */
  mono?: boolean;
  /** 형식 오류를 aria-invalid와 빨간 테두리로 알린다 */
  invalid?: boolean;
  /** 팝업 위치 계산처럼 입력란 요소가 필요할 때 */
  ref?: Ref<HTMLInputElement>;
  /** 폭 같은 배치 조정용. 색·모양은 size·mono·invalid로만 바꾼다 */
  className?: string;
}

/** Studio UI 공용 한 줄 입력란 */
export function TextInput({
  value,
  onChange,
  type = 'text',
  size = 'md',
  mono = false,
  invalid = false,
  ref,
  className,
  ...native
}: TextInputProps) {
  return (
    <input
      {...native}
      ref={ref}
      type={type}
      className={clsx(styles.input, styles[size], mono && styles.mono, className)}
      value={value}
      aria-invalid={invalid}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
