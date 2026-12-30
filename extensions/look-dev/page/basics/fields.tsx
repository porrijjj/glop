import { useState } from 'react';
import { type Attached, Field, Search, TextBox, Thumb } from '#page/for-pieces.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

function Find() {
  const [words, setWords] = useState('');
  return <Search label="Search tasks" value={words} onChange={setWords} />;
}

function Name() {
  const [name, setName] = useState('Harbor lamps');
  return <Field aria-label="Name" value={name} onChange={(event) => setName(event.target.value)} />;
}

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

function WriteWithFiles() {
  const [words, setWords] = useState('The hook reads better from here.');
  return (
    <div className="stack tight">
      <TextBox
        label="Write a comment"
        value={words}
        onChange={setWords}
        attached={useFiles()}
        does="Comment"
        onSend={() => setWords('')}
      />
    </div>
  );
}

function Write({ failed }: { failed?: string }) {
  const [words, setWords] = useState(failed === undefined ? '' : 'The hook still reads thin from the pier.');
  return (
    <div className="stack tight">
      <TextBox
        label="Write a comment"
        value={words}
        onChange={setWords}
        does="Comment"
        onSend={() => setWords('')}
        {...(failed !== undefined && { failed })}
      />
    </div>
  );
}

export default function Fields() {
  return (
    <Topic
      name="Inputs"
      about="Text input controls for search, comments, and forms. Draft text is preserved until submitted or cleared."
    >
      <Example name="Search" about="Placeholder text names the collection being searched.">
        <div className="as-list">
          <Find />
        </div>
      </Example>
      <Example name="Single line" about="For a name or a URL. Press Enter to submit the form.">
        <div className="as-list">
          <Name />
        </div>
      </Example>
      <Example name="Text" about="Multiline text box. Press Enter to submit and Shift+Enter for a new line.">
        <Write />
      </Example>
      <Example name="Files" about="Attach files with the button, or paste or drop them onto the box.">
        <WriteWithFiles />
      </Example>
      <Example name="Send error" about="Keeps the user’s draft intact and displays the error message below the input.">
        <Write failed="Connection lost. Try again." />
      </Example>
    </Topic>
  );
}
