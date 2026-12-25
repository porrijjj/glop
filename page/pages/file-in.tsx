/** The viewer at one place of the page, with all that the page knows about its file. */
import type { ComponentProps } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { load } from '#page/data/load.ts';
import { Viewer } from '#page/viewer/viewer.tsx';
import { Files } from '#page/views/files.tsx';
import { useFileIcon } from '#page/views/file-icon.ts';
import { useShown } from '#page/views/record.tsx';
import { useFileFacts } from './file-facts.tsx';
import { useTalk } from './file-talk.tsx';
import { alikeOf, type Known } from './file-title-in.tsx';

interface Props extends Pick<ComponentProps<typeof Viewer>, 'kept' | 'above' | 'tools' | 'corner' | 'talk'> {
  place: string;
  known: Known;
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
      iconOf={useFileIcon()}
      load={load}
      draw={draw}
      linkTo={linkTo}
      shelf={shelf}
      talk={talk}
      {...place}
    />
  );
}
