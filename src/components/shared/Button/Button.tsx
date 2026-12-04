import clsx from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

import styles from './Button.module.scss';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger';
export type ButtonSize = 'sm' | 'md';
/** 버튼이 놓이는 영역의 색 체계. studio는 어두운 작업 공간, owl은 사이드바·편집기(Night Owl) */
export type ButtonTone = 'studio' | 'owl';

type NativeButtonProps = Pick<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onClick' | 'title' | 'aria-label'
>;

interface ButtonProps extends NativeButtonProps {
  children: ReactNode;
  /** 폼 제출 버튼이면 submit. 기본은 button이라 폼 안에서도 실수로 제출하지 않는다 */
  type?: 'button' | 'submit';
  variant?: ButtonVariant;
  size?: ButtonSize;
  tone?: ButtonTone;
  disabled?: boolean;
  /** 처리 중이면 누를 수 없게 하고 aria-busy로 알린다 */
  busy?: boolean;
  /** 폭·정렬 같은 배치 조정용. 색·모양은 variant·size·tone으로만 바꾼다 */
  className?: string;
}

/** Studio UI 공용 텍스트 버튼 */
export function Button({
  children,
  type = 'button',
  variant = 'secondary',
  size = 'md',
  tone = 'studio',
  disabled = false,
  busy = false,
  className,
  ...native
}: ButtonProps) {
  return (
    <button
      {...native}
      type={type}
      className={clsx(styles.button, styles[variant], styles[size], styles[tone], className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
    >
      {children}
    </button>
  );
}
