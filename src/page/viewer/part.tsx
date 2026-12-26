/** A file as a part of a text, drawn by its type. */
import { use, type ComponentProps, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useAgain } from '#page/pieces/again.ts';
import { DrawnBy } from '#page/viewer/drawn-by.tsx';
import type { Load, Names } from '#page/pieces/file-type.ts';
import { sayBroken } from '#page/pieces/words.ts';
import { useLookOf } from './types.ts';

/** In its place, why it isn't there. */
export const Gone = (props: ComponentProps<typeof Absent>) => (
  <div className="overflow-hidden rounded-2">
    <Absent {...props} />
  </div>
);

interface Props {
  file: File;
  type: NonNullable<File['type']>;
  load: Load;
  /** What opens it in the viewer. */
  href: string;
  /** When nobody can show this type here. */
  otherwise: ReactNode;
  /** It is what explains a record, so a text is written out in full. */
  document?: Names;
}

export function Part({ file, type, otherwise, document, ...around }: Props) {
  const look = use(useLookOf()(type));
  const { again, isDamaged, fail } = useAgain(file);
  if (!look) return otherwise;
  const refused = look.refuses?.(file);
  if (refused !== undefined) return <Gone says={refused} name={file.name} />;
  if (isDamaged) return <Gone {...sayBroken(file)} name={file.name} />;
  return (
    <DrawnBy extension={look.by}>
      {document && look.Document ? (
        <look.Document key={again} file={file} load={around.load} broken={fail} {...document} />
      ) : (
        <look.Inline key={again} file={file} broken={fail} {...around} />
      )}
    </DrawnBy>
  );
}
