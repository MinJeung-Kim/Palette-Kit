// File System Access API 중 TypeScript DOM 타입에 없는 폴더 선택 창만 선언한다.
// Chromium 계열에만 있으므로 선택 속성으로 두고, core/fsWriter.ts에서 기능 감지 후 호출한다.

interface DirectoryPickerOptions {
  mode?: 'read' | 'readwrite';
}

interface Window {
  showDirectoryPicker?: (options?: DirectoryPickerOptions) => Promise<FileSystemDirectoryHandle>;
}
