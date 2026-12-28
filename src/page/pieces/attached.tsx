/** The files that somebody adds to what they write. */
import { useRef, useState, type DragEvent, type ClipboardEvent, type ReactNode } from 'react';
import { Button } from './button.tsx';
import { Tile } from './shelf.tsx';
import { Thumb } from './thumb.tsx';

/** What a box has of them, and what somebody can do with that. */
export interface Attached {
  /** `shows` is each in small. Left out while it is on its way. */
  files: readonly { id: string; name: string; shows?: ReactNode }[];
  onAdd: (files: readonly File[]) => void;
  onRemove: (id: string) => void;
}

/** Whether there is nothing to send. */
export const isEmpty = (text: string, attached?: Attached) => text.trim() === '' && (attached?.files.length ?? 0) === 0;

export const AttachedFiles = ({ files, onRemove, locked }: Omit<Attached, 'onAdd'> & { locked: boolean }) => (
  <ul className="flex min-w-0 flex-wrap gap-2">
    {files.map(({ id, name, shows }) => (
      <li key={id} className="w-attached">
        <Tile
          name={name}
          corner={!locked && <Button look="small" icon="close" label={`Remove ${name}`} onClick={() => onRemove(id)} />}
        >
          {shows ?? <Thumb place="tile" icon="file" preview={null} coming />}
        </Tile>
      </li>
    ))}
  </ul>
);

export function AttachButton({ onAdd }: Pick<Attached, 'onAdd'>) {
  const field = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button look="bare" icon="attach" label="Attach files" onClick={() => field.current?.click()} />
      <input
        ref={field}
        type="file"
        multiple
        hidden
        onChange={({ currentTarget }) => {
          onAdd([...(currentTarget.files ?? [])]);
          currentTarget.value = ''; // so the same one can be chosen again
        }}
      />
    </>
  );
}

const hasFiles = ({ dataTransfer }: DragEvent) => dataTransfer.types.includes('Files');

/** For what takes files that somebody pastes or drops anywhere on it. Without `onAdd` it takes none. */
export function useDropping(onAdd: ((files: readonly File[]) => void) | undefined) {
  const [isOver, setOver] = useState(false);
  const takes = {
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      setOver(true);
    },
    onDragLeave: ({ currentTarget, relatedTarget }: DragEvent) => {
      if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) setOver(false);
    },
    // Before the words get it, which would take in what is dropped or pasted as text
    onDropCapture: (event: DragEvent) => {
      setOver(false);
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.stopPropagation();
      onAdd?.([...event.dataTransfer.files]);
    },
    onPasteCapture: (event: ClipboardEvent) => {
      const { files, types } = event.clipboardData;
      // Words come with a picture of them, as from a table
      if (files.length === 0 || types.includes('text/plain')) return;
      event.preventDefault();
      event.stopPropagation();
      onAdd?.([...files]);
    },
  };
  return { takes: onAdd ? takes : {}, isOver };
}
