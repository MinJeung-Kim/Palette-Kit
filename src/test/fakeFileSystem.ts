// 테스트용 메모리 폴더. core/fsWriter의 핸들 인터페이스를 구현해 File System Access API를 대신한다.
import type { FsDirectoryHandle, FsEntry, FsFileHandle, FsWritable } from '../core/fsWriter';

function notFound(): DOMException {
  return new DOMException('찾을 수 없습니다', 'NotFoundError');
}

function typeMismatch(): DOMException {
  return new DOMException('종류가 다릅니다', 'TypeMismatchError');
}

/** 경로의 부모 폴더와 파일명. create면 중간 폴더를 만든다. */
function descend(
  root: FakeDirectory,
  path: string,
  create: boolean,
): { parent: FakeDirectory | undefined; fileName: string | undefined } {
  const segments = path.split('/');
  const fileName = segments.pop();
  let parent: FakeDirectory | undefined = root;
  for (const segment of segments) {
    if (!parent) break;
    let next: FakeDirectory | undefined = parent.directories.get(segment);
    if (!next && create) {
      next = new FakeDirectory(segment);
      parent.directories.set(segment, next);
    }
    parent = next;
  }
  return { parent, fileName };
}

export class FakeFile implements FsFileHandle {
  readonly kind = 'file';
  readonly name: string;
  content: string;

  constructor(name: string, content = '') {
    this.name = name;
    this.content = content;
  }

  async getFile(): Promise<{ text(): Promise<string> }> {
    const content = this.content;
    return { text: async () => content };
  }

  async createWritable(): Promise<FsWritable> {
    let buffer = '';
    return {
      write: async (data) => {
        buffer += data;
      },
      close: async () => {
        this.content = buffer;
      },
    };
  }
}

export class FakeDirectory implements FsDirectoryHandle {
  readonly kind = 'directory';
  readonly name: string;
  readonly directories = new Map<string, FakeDirectory>();
  readonly files = new Map<string, FakeFile>();

  constructor(name: string) {
    this.name = name;
  }

  async getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FakeDirectory> {
    if (this.files.has(name)) throw typeMismatch();
    const existing = this.directories.get(name);
    if (existing) return existing;
    if (!options?.create) throw notFound();
    const created = new FakeDirectory(name);
    this.directories.set(name, created);
    return created;
  }

  async getFileHandle(name: string, options?: { create?: boolean }): Promise<FakeFile> {
    if (this.directories.has(name)) throw typeMismatch();
    const existing = this.files.get(name);
    if (existing) return existing;
    if (!options?.create) throw notFound();
    const created = new FakeFile(name);
    this.files.set(name, created);
    return created;
  }

  async *values(): AsyncGenerator<FsEntry> {
    for (const name of this.directories.keys()) yield { kind: 'directory', name };
    for (const name of this.files.keys()) yield { kind: 'file', name };
  }

  /** `a/b.md` 같은 경로에 파일을 미리 만든다 */
  addFile(path: string, content: string): void {
    const { parent, fileName } = descend(this, path, true);
    if (parent && fileName) parent.files.set(fileName, new FakeFile(fileName, content));
  }

  /** 경로의 파일 내용. 없으면 undefined */
  readFile(path: string): string | undefined {
    const { parent, fileName } = descend(this, path, false);
    return fileName ? parent?.files.get(fileName)?.content : undefined;
  }
}
