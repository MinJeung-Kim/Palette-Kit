import { useEffect, useState } from 'react';

/** 토스트가 화면에 머무는 시간 */
export const TOAST_DURATION_MS = 3000;

interface ToastState {
  id: number;
  message: string;
}

/** 잠깐 보였다 사라지는 안내 한 줄. 같은 문구를 다시 보내도 머무는 시간을 새로 센다. */
export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const show = (message: string) => {
    setToast((prev) => ({ id: (prev?.id ?? 0) + 1, message }));
  };

  return { message: toast?.message ?? null, show };
}
