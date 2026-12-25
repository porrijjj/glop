/** A file as a part of a text, drawn by its type. */
import { use, type ComponentProps, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useAgain } from '#page/pieces/again.ts';
import type { Load } from '#page/pieces/file-type.ts';
import { sayBroken } from '#page/pieces/words.ts';
import { lookOf } from './types.ts';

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
}

export function Part({ file, type, otherwise, ...around }: Props) {
  const look = use(lookOf(type));
  const { again, isDamaged, fail } = useAgain(file);
  if (!look) return otherwise;
  const refused = look.refuses?.(file);
  if (refused !== undefined) return <Gone says={refused} name={file.name} />;
  if (isDamaged) return <Gone {...sayBroken(file)} name={file.name} />;
  return <look.Inline key={again} file={file} broken={fail} {...around} />;
}
