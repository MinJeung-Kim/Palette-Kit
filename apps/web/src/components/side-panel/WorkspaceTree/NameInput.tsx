import { useEffect, useId, useRef, useState } from 'react';

import styles from './WorkspaceTree.module.scss';

interface NameInputProps {
  initialValue: string;
  /** 입력 중인 이름의 문제를 안내 문구로 돌려준다. 문제가 없으면 null */
  validate: (value: string) => string | null;
  onCommit: (value: string) => void;
  onCancel: () => void;
}

/**
 * 트리 안의 이름 입력란. 입력하는 즉시 이름을 검증해 문제가 있으면 입력란을 빨갛게 표시하고
 * Enter로 확정하지 않는다. 화면에 오류 문구는 띄우지 않고, 사유는 보조 기술에만 설명으로 알린다.
 * 빈 이름으로 Enter, Esc, 포커스 이탈은 취소한다. 이름 변경이면 확장자 앞까지 골라 둔다.
 */
export function NameInput({ initialValue, validate, onCommit, onCancel }: NameInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const doneRef = useRef(false);
  const errorId = useId();
  const [error, setError] = useState<string | null>(null);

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

  const submit = () => {
    const value = ref.current?.value ?? '';
    if (value.trim() === '') return finish(false);
    const problem = validate(value);
    if (problem) return setError(problem);
    finish(true);
  };

  return (
    <span className={styles.nameField}>
      <input
        ref={ref}
        className={error ? styles.nameInputError : styles.nameInput}
        aria-label="이름"
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        defaultValue={initialValue}
        onChange={(event) => {
          const value = event.target.value;
          setError(value.trim() === '' ? null : validate(value));
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            submit();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            finish(false);
          }
        }}
        onBlur={() => finish(false)}
      />
      {error && (
        <span id={errorId} className={styles.nameError}>
          {error}
        </span>
      )}
    </span>
  );
}
