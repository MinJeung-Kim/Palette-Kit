import { currentFileOf, type FolderMessage, useStudioStore, wikiTab } from '@/store/useStudioStore';
import { FileIcon } from '@/components/shared/FileIcon/FileIcon';
import { TreeFolder } from '@/components/shared/TreeFolder/TreeFolder';
import styles from './WikiFiles.module.scss';

const WIKI_FOLDER = 'wiki';

const FOLDER_NOTICES: Record<FolderMessage, { text: string; error: boolean }> = {
  seeded: {
    text: 'wiki/ 폴더가 없어 기본 문서 8종을 만들었습니다. 파일을 누르면 위 편집기에서 열립니다.',
    error: false,
  },
  loaded: { text: '기존 wiki/ 문서를 읽었습니다. 앱은 이 문서를 고치지 않습니다.', error: false },
  empty: {
    text: 'wiki/ 폴더에 .md 문서가 없습니다. 문서를 추가한 뒤 다시 연결해 주세요.',
    error: false,
  },
  unsupported: {
    text: '이 브라우저는 로컬 폴더 연결을 지원하지 않습니다. Chrome이나 Edge에서 열어 주세요.',
    error: true,
  },
  blocked: {
    text: '이 폴더는 선택할 수 없습니다. 새 하위 폴더를 만들어 선택해 주세요.',
    error: true,
  },
  denied: {
    text: '폴더 편집 권한이 거부되었습니다. 다시 연결하고 권한을 허용해 주세요.',
    error: true,
  },
  failed: { text: '폴더를 읽거나 쓰지 못했습니다. 다시 연결해 주세요.', error: true },
};

/** 파일 트리의 wiki 폴더: 연결 안내·결과 문구와 접고 펼 수 있는 wiki 문서 목록 */
export function WikiFiles() {
  const folder = useStudioStore((s) => s.folder);
  const wikiDocs = useStudioStore((s) => s.wikiDocs);
  const message = useStudioStore((s) => s.folderMessage);
  const currentFile = useStudioStore(currentFileOf);
  const openTopTab = useStudioStore((s) => s.openTopTab);
  const notice = message ? FOLDER_NOTICES[message] : null;

  return (
    <>
      {notice && (
        <p
          className={notice.error ? styles.error : styles.notice}
          role={notice.error ? 'alert' : 'status'}
        >
          {notice.text}
        </p>
      )}
      {folder === null ? (
        <p className={styles.notice}>
          아래 [로컬 폴더 연결]을 누르면 디자인 규칙 문서(wiki/)를 만들고 여기에 보여 줍니다.
        </p>
      ) : (
        <ul className={styles.tree}>
          <TreeFolder name={WIKI_FOLDER} listLabel="wiki 문서">
            {wikiDocs.map((doc) => {
              const tab = wikiTab(doc.fileName);
              return (
                <li key={doc.fileName}>
                  <button
                    type="button"
                    className={styles.file}
                    aria-current={currentFile === tab}
                    onClick={() => openTopTab(tab)}
                  >
                    <FileIcon kind="md" />
                    {doc.fileName}
                  </button>
                </li>
              );
            })}
          </TreeFolder>
        </ul>
      )}
    </>
  );
}
