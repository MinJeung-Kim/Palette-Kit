import clsx from 'clsx';

import styles from './SegmentedControl.module.scss';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
  /** 비활성 사유 등 보조 설명 (툴팁) */
  hint?: string;
}

interface SegmentedControlProps<T extends string> {
  /** 버튼 묶음의 이름 (보조 기술용) */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
}

/** 하나만 고르는 버튼 묶음. 선택 상태는 aria-pressed로 알린다. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
}: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-label={label} className={clsx(styles.group, styles[size])}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.option}
          aria-pressed={option.value === value}
          disabled={option.disabled}
          title={option.hint}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
