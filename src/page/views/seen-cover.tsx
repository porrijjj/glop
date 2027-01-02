/** A file in small, as somebody sees it. */
import type { Cover as File } from '#calls/shapes/files.ts';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import { Program } from '#page/pieces/program.tsx';
import { Thumb } from '#page/pieces/thumb.tsx';
import { sayAbsent } from '#page/pieces/words.ts';
import { IfDrawn } from '#page/viewer/if-drawn.tsx';
import { absentOf, type Kind } from './absent-of.ts';
import { DrawnCover } from './drawn-cover.tsx';
import { useFileIcon } from './file-icon.ts';
import { WebsiteCover } from './website-cover.tsx';

export interface Props extends Pick<Kind, 'place'> {
  file: File;
  /** Where its card or tile leads. It can come alive there while somebody points at that. */
  href?: string;
}

export function SeenCover({ file, place, href }: Props) {
  const { type, state, name, program, starts = false } = file;
  const isElsewhere = useElsewhere();
  const kind: Kind = { place, icon: useFileIcon()(file) };
  const none = <Thumb {...kind} preview={null} absent={absentOf(kind, file, { says: sayAbsent(state) })} />;
  if (isElsewhere(file)) return <WebsiteCover {...kind} file={file} />;
  if (type === null && !state && (starts || program !== undefined))
    return <Thumb {...kind} preview={null} instead={<Program name={program ?? name} place={place} />} />;
  if (type === null || state) return none;
  return (
    <IfDrawn type={type} instead={none} before={<Thumb {...kind} preview={null} coming />}>
      <DrawnCover {...kind} file={file} type={type} href={href} otherwise={none} />
    </IfDrawn>
  );
}
