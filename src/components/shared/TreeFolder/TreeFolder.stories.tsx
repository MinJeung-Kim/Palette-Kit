import preview from '#.storybook/preview';
import { FileIcon } from '@/components/shared/FileIcon/FileIcon';
import { TreeFolder } from './TreeFolder';

const SAMPLE_DOCS = ['01-color-rules.md', '02-ui-dashboard.md', '03-landing-conversion.md'];

function SampleTree() {
  return (
    <ul>
      <TreeFolder name="wiki" listLabel="wiki 문서">
        {SAMPLE_DOCS.map((name) => (
          <li key={name}>
            <button type="button">
              <FileIcon kind="md" />
              {name}
            </button>
          </li>
        ))}
      </TreeFolder>
    </ul>
  );
}

const meta = preview.meta({
  title: 'Shared/TreeFolder',
  parameters: { layout: 'centered', backgrounds: { default: 'dark' } },
});

export const WikiFolder = meta.story({ render: () => <SampleTree /> });
