/** The name of an open file, and of the one it is compared with. */
import type { useFile } from '#page/data/file.ts';
import { FileTitle } from '#page/viewer/file-title.tsx';
import type { Kept } from '#page/viewer/kept.ts';
import { filesOf, type Alike } from '#page/viewer/sides.ts';
import { nameOf, type Shown } from '#page/views/facts.tsx';
import { useShown } from '#page/views/record.tsx';

export type Known = NonNullable<ReturnType<typeof useFile>['data']>;

/** The same file in the other forks, each under the name of its record. */
const alikeOf = ({ of, alike }: Known, shown: Shown): Alike | undefined =>
  of && alike.length > 0
    ? {
        own: nameOf(shown, of.record).name,
        others: alike.map(({ record: id, file }) => ({ id, name: nameOf(shown, id).name, file })),
      }
    : undefined;

/** What shows, and what else could stand beside it. */
export function comparedOf(known: Known, shown: Shown, { against }: Pick<Kept, 'against'>) {
  const alike = alikeOf(known, shown);
  return { alike, files: filesOf(known.file, alike, against) };
}

interface TitleProps {
  known: Known;
  kept: Kept;
  part: string | undefined;
  /** Which one it is of several, such as "2 of 4". */
  count?: string | undefined;
}

/** Its name, for whatever is above it, or that of the part it is. */
export function TitleIn({ known, kept, part, count }: TitleProps) {
  const { files } = comparedOf(known, useShown()(known.names), kept);
  return <FileTitle files={files} kept={kept} title={part} count={count} />;
}
