// 브라우저 파일 내려받기 래퍼. 임시 객체 URL은 클릭 직후 해제한다.

/** Blob을 지정한 파일 이름으로 내려받게 한다 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
