/** The viewer at one place of the page, with all that the page knows about its file. */
import type { ComponentProps } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { useFile } from '#page/data/file.ts';
import { load } from '#page/data/load.ts';
import { FileTitle } from '#page/viewer/file-title.tsx';
import { filesOf, type Alike } from '#page/viewer/sides.ts';
import { Viewer } from '#page/viewer/viewer.tsx';
import { nameOf, type Shown } from '#page/views/facts.tsx';
import { Files } from '#page/views/files.tsx';
import { useShown } from '#page/views/record.tsx';
import { useFileFacts } from './file-facts.tsx';
import { useTalk } from './file-talk.tsx';

type Known = NonNullable<ReturnType<typeof useFile>['data']>;

/** The same file in the other forks, each under the name of its record. */
const alikeOf = ({ of, alike }: Known, shown: Shown): Alike | undefined =>
  of && alike.length > 0
    ? {
        own: nameOf(shown, of.record).name,
        others: alike.map(({ record: id, file }) => ({ id, name: nameOf(shown, id).name, file })),
      }
    : undefined;

interface Props extends Pick<ComponentProps<typeof Viewer>, 'kept' | 'above' | 'tools' | 'corner' | 'talk'> {
  place: string;
  known: Known;
}

/** Its name, for whatever is above it, or that of the part it is. */
export function TitleIn({ known, kept, part }: Pick<Props, 'known' | 'kept'> & { part: string | undefined }) {
  const alike = alikeOf(known, useShown()(known.names));
  return <FileTitle files={filesOf(known.file, alike, kept.against)} kept={kept} title={part} />;
}

/** Only a file of a step has comments of its own. */
export function FileIn(props: Props) {
  const { of } = props.known;
  return of ? <Commented {...props} of={of} /> : <Plain {...props} />;
}

function Commented({ of, ...props }: Props & { of: NonNullable<Known['of']> }) {
  const { known, place } = props;
  const shown = useShown()(known.names);
  return <Plain {...props} talk={useTalk(place, { ...known, shown, of })} />;
}

const shelf = (files: readonly File[]) => <Files files={files} />;

function Plain({ known, talk, ...place }: Props) {
  const shown = useShown()(known.names);
  const { draw, linkTo } = useFileFacts(shown);
  return (
    <Viewer
      file={known.file}
      alike={alikeOf(known, shown)}
      load={load}
      draw={draw}
      linkTo={linkTo}
      shelf={shelf}
      talk={talk}
      {...place}
    />
  );
}
