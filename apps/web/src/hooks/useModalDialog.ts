import { type RefObject, useEffect } from 'react';

/**
 * 브라우저 <dialog>를 모달로 열고 Esc(cancel)를 onClose로 넘긴다.
 * showModal이 없는 환경(구형 브라우저·jsdom)에서는 open 속성으로 연다.
 */
export function useModalDialog(ref: RefObject<HTMLDialogElement | null>, onClose: () => void) {
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [ref, onClose]);
}
