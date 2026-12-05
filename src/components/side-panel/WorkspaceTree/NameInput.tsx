import { useEffect, useRef } from 'react';

import styles from './WorkspaceTree.module.scss';

interface NameInputProps {
  initialValue: string;
  onCommit: (value: string) => void;
  onCancel: () => void;
}

/**
 * 트리 안의 이름 입력란. Enter로 확정, Esc·포커스 이탈로 취소한다.
 * 이름 변경이면 확장자 앞까지 골라 둔다.
 */
export function NameInput({ initialValue, onCommit, onCancel }: NameInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.focus();
    const dot = initialValue.lastIndexOf('.');
    input.setSelectionRange(0, dot > 0 ? dot : initialValue.length);
  }, [initialValue]);

  const finish = (commit: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (commit) onCommit(ref.current?.value ?? '');
    else onCancel();
  };

  return (
    <input
      ref={ref}
      className={styles.nameInput}
      aria-label="이름"
      defaultValue={initialValue}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          finish(true);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          finish(false);
        }
      }}
      onBlur={() => finish(false)}
    />
  );
}
