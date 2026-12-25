/** A file in small, wherever one is shown: on a card, on a tile and at the start of a row. */
import { Suspense } from 'react';
import type { Cover as File } from '#calls/shapes/files.ts';
import { useProject } from '#page/data/project.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { iconOf } from '#page/pieces/icons.ts';
import { Thumb } from '#page/pieces/thumb.tsx';
import { sayAbsent } from '#page/pieces/words.ts';
import { absentOf, DrawnCover, type Kind } from './drawn-cover.tsx';

interface Props extends Pick<Kind, 'place'> {
  file: File;
  /** Where its card or tile leads. It can come alive there while somebody points at that. */
  href?: string;
}

export function Cover({ file, place, href }: Props) {
  const { fileTypes } = useProject().setup;
  const { type, state, link } = file;
  const kind: Kind = { place, icon: iconOf(fileTypes.find(({ id }) => id === type)?.icon ?? 'file') };
  const none = <Thumb {...kind} preview={null} absent={absentOf(kind, file, sayAbsent(state))} />;
  if (type === null || state) return none;
  if (link !== undefined) return <Thumb {...kind} preview={null} />;
  return (
    <Guarded of={type} instead={<Thumb {...kind} preview={null} />}>
      <Suspense fallback={<Thumb {...kind} preview={null} coming />}>
        <DrawnCover {...kind} file={file} type={type} href={href} otherwise={none} />
      </Suspense>
    </Guarded>
  );
}
