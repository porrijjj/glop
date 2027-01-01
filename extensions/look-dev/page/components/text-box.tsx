import { useState } from 'react';
import { type Attached, TextBox, Thumb } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

/** Whatever you add is only on this page. */
function useFiles(): Attached {
  const [files, setFiles] = useState<{ id: string; name: string; preview: string | null }[]>([
    { id: 'pier', name: 'pier-at-dusk.md', preview: null },
  ]);
  const onAdd = (more: readonly File[]) =>
    setFiles([
      ...files,
      ...more.map((file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      })),
    ]);
  return {
    files: files.map(({ id, name, preview }) => ({
      id,
      name,
      shows: <Thumb place="tile" icon="file" preview={preview} />,
    })),
    onAdd,
    onRemove: (id) => setFiles(files.filter((file) => file.id !== id)),
  };
}

interface Props {
  start?: string;
  failed?: string;
  attached?: Attached;
}

function Write({ start = '', ...more }: Props) {
  const [words, setWords] = useState(start);
  return (
    <div className="stack">
      <TextBox
        label="Write a comment"
        value={words}
        onChange={setWords}
        does="Comment"
        onSend={() => setWords('')}
        {...more}
      />
    </div>
  );
}

const WithFiles = () => <Write start="The hook reads better from here." attached={useFiles()} />;

export default {
  name: 'Text box',
  about: 'Takes formatted text, such as a comment or reply.',
  examples: [
    { name: 'Empty', size: 'half', shows: <Write /> },
    { name: 'While writing', size: 'half', shows: <Write start="Keep the hook under **600 triangles**." /> },
    { name: 'With files', size: 'half', shows: <WithFiles /> },
    {
      name: 'Could not send',
      size: 'half',
      shows: <Write start="The hook still reads thin from the pier." failed="Connection lost. Try again." />,
    },
  ],
  rules: [
    'It displays formatting as it will look once sent.',
    'Enter sends, and Shift+Enter starts a new line.',
    'Its buttons appear only while someone is writing.',
    'A draft stays until sent or cleared, including when sending fails.',
  ],
} satisfies Part;
