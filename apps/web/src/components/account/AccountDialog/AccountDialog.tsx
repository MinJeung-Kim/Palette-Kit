import { type FormEvent, type ReactNode, useId, useRef } from 'react';

import { useModalDialog } from '@/hooks/useModalDialog';
import { Button } from '@/components/shared/Button/Button';
import styles from './AccountDialog.module.scss';

interface AccountDialogProps {
  title: string;
  /** 제목 아래 안내 (예: 다른 기기 로그인이 끊긴다는 경고) */
  guide?: ReactNode;
  /** 입력란·탭 */
  children: ReactNode;
  /** 입력란 아래 오류 문구. 없으면 null */
  error: string | null;
  submitLabel: string;
  submitVariant?: 'primary' | 'danger';
  busy: boolean;
  onSubmit: () => void;
  onClose: () => void;
}

/** 계정 창 공용 틀: 제목·안내·입력란·오류·[취소][확인]. 브라우저 <dialog>로 띄운다 */
export function AccountDialog({
  title,
  guide,
  children,
  error,
  submitLabel,
  submitVariant = 'primary',
  busy,
  onSubmit,
  onClose,
}: AccountDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useModalDialog(ref, onClose);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) onSubmit();
  };

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {guide && <p className={styles.guide}>{guide}</p>}
        {children}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <Button onClick={onClose}>취소</Button>
          <Button type="submit" variant={submitVariant} busy={busy}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
