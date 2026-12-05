import clsx from 'clsx';

import styles from './Select.module.scss';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  /** 선택 상자의 이름 (보조 기술용) */
  label: string;
  options: readonly SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** sm은 좁은 도구 막대, md는 폼·팔레트 바 */
  size?: 'sm' | 'md';
  disabled?: boolean;
}

/** 하나만 고르는 선택 상자. 좁은 도구 막대에서 버튼 묶음 대신 쓴다. */
export function Select<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
  disabled = false,
}: SelectProps<T>) {
  return (
    <select
      className={clsx(styles.select, styles[size])}
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => {
        // 옵션 목록에 있는 값만 넘겨 문자열을 T로 좁힌다
        const next = options.find((option) => option.value === event.target.value);
        if (next) onChange(next.value);
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
