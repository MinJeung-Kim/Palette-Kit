// 같은 문서 안의 화면 변화를 View Transition으로 감싼다.
// 지원하지 않거나 사용자가 동작 줄이기를 켠 경우에는 바로 바꾼다.
import { flushSync } from 'react-dom';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function runViewTransition(update: () => void): void {
  const reduceMotion = window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
  if (typeof document.startViewTransition !== 'function' || reduceMotion) {
    update();
    return;
  }
  // 전환 직전 화면을 찍은 뒤 React 갱신을 동기로 반영해야 새 화면이 캡처된다
  document.startViewTransition(() => {
    flushSync(update);
  });
}
