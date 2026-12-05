import { IconButton } from '@/components/shared/IconButton/IconButton';
import { TextInput } from '@/components/shared/TextInput/TextInput';
import styles from './WorkspaceTree.module.scss';
import { Icon } from '@/components/shared/Icon/Icon';

interface WorkspaceToolbarProps {
  onUpload: () => void;
  onNewFile: () => void;
  onNewFolder: () => void;
  onReset: () => void;
  onDownloadZip: () => void;
  query: string;
  onQueryChange: (query: string) => void;
}

/** 작업 공간 도구 막대: 업로드·새 파일·새 폴더·처음 상태로·작업 공간 ZIP과 이름 검색 */
export function WorkspaceToolbar({
  onUpload,
  onNewFile,
  onNewFolder,
  onReset,
  onDownloadZip,
  query,
  onQueryChange,
}: WorkspaceToolbarProps) {
  return (
    <>
      <div className={styles.toolbar} role="toolbar" aria-label="작업 공간">
        <IconButton
          label="업로드"
          hint="업로드 (텍스트·이미지, 파일당 5MB)"
          tone="owl"
          onClick={onUpload}
        >
          <Icon name="upload" />
        </IconButton>
        <IconButton label="새 파일" tone="owl" onClick={onNewFile}>
          <Icon name="filePlus" />
        </IconButton>
        <IconButton label="새 폴더" tone="owl" onClick={onNewFolder}>
          <Icon name="folderPlus" />
        </IconButton>
        <IconButton
          label="처음 상태로"
          hint="처음 상태로 (고친 내용·새 파일·올린 파일을 지움)"
          tone="owl"
          onClick={onReset}
        >
          <Icon name="reset" />
        </IconButton>
        <IconButton
          label="작업 공간 ZIP"
          hint="지금 파일을 ZIP으로 내려받기"
          tone="owl"
          onClick={onDownloadZip}
        >
          <Icon name="download" />
        </IconButton>
      </div>
      <TextInput
        className={styles.search}
        value={query}
        onChange={onQueryChange}
        placeholder="파일 이름 검색"
        aria-label="파일 이름 검색"
        size="sm"
        autoComplete="off"
      />
    </>
  );
}
