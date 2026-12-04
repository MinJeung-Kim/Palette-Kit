// JSZip 래퍼. JSZip은 이 파일에서만 import한다 (.claude/rules/common.md "외부 라이브러리 사용").
import JSZip from 'jszip';

export interface ZipEntry {
  /** ZIP 안의 `/` 구분 상대 경로 */
  path: string;
  content: string;
  /** 실행 권한(755)을 줄 파일 */
  executable?: boolean;
  /** content가 base64로 인코딩된 바이너리(이미지 등)면 true */
  base64?: boolean;
}

const EXECUTABLE_MODE = 0o755;
const FILE_MODE = 0o644;

/** 텍스트 파일 목록을 ZIP Blob으로 묶는다. 실행 권한을 남기려고 UNIX 플랫폼으로 만든다. */
export async function createZipBlob(entries: readonly ZipEntry[]): Promise<Blob> {
  const zip = new JSZip();
  for (const entry of entries) {
    zip.file(entry.path, entry.content, {
      unixPermissions: entry.executable ? EXECUTABLE_MODE : FILE_MODE,
      base64: entry.base64 ?? false,
    });
  }
  return zip.generateAsync({ type: 'blob', platform: 'UNIX' });
}

/** ZIP Blob을 다시 풀어 경로별 텍스트를 돌려준다 (테스트·검증용) */
export async function readZipBlob(blob: Blob): Promise<Map<string, string>> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const files = new Map<string, string>();
  for (const file of Object.values(zip.files)) {
    if (!file.dir) files.set(file.name, await file.async('string'));
  }
  return files;
}
