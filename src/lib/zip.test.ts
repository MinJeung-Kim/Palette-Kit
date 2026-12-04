import { describe, expect, it } from 'vitest';

import { createZipBlob, readZipBlob } from './zip';

describe('createZipBlob', () => {
  it('경로별 텍스트를 담은 ZIP을 만들고 다시 풀면 같은 내용이다', async () => {
    const blob = await createZipBlob([
      { path: 'package.json', content: '{}' },
      { path: 'src/App.tsx', content: 'export function App() {}' },
      { path: 'setup.sh', content: '#!/bin/sh', executable: true },
    ]);

    const files = await readZipBlob(blob);
    expect(Object.fromEntries(files)).toEqual({
      'package.json': '{}',
      'src/App.tsx': 'export function App() {}',
      'setup.sh': '#!/bin/sh',
    });
  });
});
