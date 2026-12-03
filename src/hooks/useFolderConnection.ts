import { pickDirectory } from '../core/fsWriter';
import { scanWikiDocs, seedDefaultWiki } from '../core/wikiRagEngine';
import { useStudioStore } from '../store/useStudioStore';

/**
 * 로컬 폴더 연결 흐름: 폴더 선택 → wiki/ 없으면 기본 문서 시딩 → wiki/*.md 스캔 → 스토어 반영.
 * 폴더 핸들은 저장하지 않으므로 새로고침하면 다시 연결한다.
 */
export function useFolderConnection() {
  const folder = useStudioStore((s) => s.folder);
  const busy = useStudioStore((s) => s.folderBusy);
  const startFolderConnect = useStudioStore((s) => s.startFolderConnect);
  const finishFolderConnect = useStudioStore((s) => s.finishFolderConnect);
  const failFolderConnect = useStudioStore((s) => s.failFolderConnect);
  const disconnect = useStudioStore((s) => s.disconnectFolder);

  const connect = async () => {
    startFolderConnect();
    const picked = await pickDirectory();
    if (picked.status !== 'picked') {
      failFolderConnect(picked.status === 'cancelled' ? null : picked.status);
      return;
    }

    try {
      const seeded = await seedDefaultWiki(picked.handle);
      const docs = await scanWikiDocs(picked.handle);
      const message = seeded ? 'seeded' : docs.length > 0 ? 'loaded' : 'empty';
      finishFolderConnect({ name: picked.handle.name, handle: picked.handle }, docs, message);
    } catch {
      // 권한 회수·디스크 오류 등. 경로·파일 내용이 담길 수 있어 오류 내용은 남기지 않는다.
      failFolderConnect('failed');
    }
  };

  return {
    folderName: folder?.name ?? null,
    busy,
    connect,
    disconnect,
  };
}
