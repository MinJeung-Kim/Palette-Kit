// 클립보드 래퍼. 권한이 없거나 지원하지 않으면 false를 돌려준다.
export async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
