import clsx from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

import type { ButtonTone } from '@/components/shared/Button/Button';
import styles from './IconButton.module.scss';

interface IconButtonProps extends Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  /** 버튼의 접근성 이름. 아이콘만 보이므로 반드시 받는다 */
  label: string;
  /** 아이콘 글자나 SVG. 보조 기술에는 label만 읽힌다 */
  children: ReactNode;
  /** 마우스를 올렸을 때 보여 줄 설명. 없으면 label을 쓴다 */
  hint?: string;
  /** sm 20px(탭 닫기 등), md 28px(도구 막대) */
  size?: 'sm' | 'md';
  tone?: ButtonTone;
  disabled?: boolean;
  /** 여백 같은 배치 조정용. 색·모양은 size·tone으로만 바꾼다 */
  className?: string;
}

/** 아이콘만 보이는 정사각형 버튼 */
export function IconButton({
  label,
  children,
  hint,
  size = 'md',
  tone = 'studio',
  disabled = false,
  className,
  onClick,
}: IconButtonProps) {
  return (
    <button
      type="button"
      className={clsx(styles.button, styles[size], styles[tone], className)}
      aria-label={label}
      title={hint ?? label}
      disabled={disabled}
      onClick={onClick}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}
