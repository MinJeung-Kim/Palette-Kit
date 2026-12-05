// 브라우저 파일 읽기 래퍼. 사용자가 파일 선택 창에서 고른 파일만 읽는다.

export function readFileAsText(file: Blob): Promise<string> {
  return file.text();
}

/** 이미지 등 바이너리를 data URL로 읽는다 (CSP img-src data: 안에서 표시) */
export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('파일을 읽지 못했습니다'));
    };
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다'));
    reader.readAsDataURL(file);
  });
}
