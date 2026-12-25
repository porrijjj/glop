/** The viewer at one place of the page, with all that the page knows about its file. */
import type { ComponentProps } from 'react';
import type { useFile } from '#page/data/file.ts';
import { load } from '#page/data/load.ts';
import { Viewer } from '#page/viewer/viewer.tsx';
import { useFileFacts } from './file-facts.tsx';
import { useTalk } from './file-talk.tsx';

type Known = NonNullable<ReturnType<typeof useFile>['data']>;

interface Props extends Pick<ComponentProps<typeof Viewer>, 'kept' | 'above' | 'talk'> {
  place: string;
  known: Known;
}

/** Only a file of a step has comments of its own. */
export function FileIn(props: Props) {
  const { of } = props.known;
  return of ? <Commented {...props} of={of} /> : <Shown {...props} />;
}

const Commented = ({ of, ...props }: Props & { of: NonNullable<Known['of']> }) => (
  <Shown {...props} talk={useTalk(props.place, { ...props.known, of })} />
);

function Shown({ known, kept, above, talk }: Props) {
  const { draw, linkTo } = useFileFacts();
  return <Viewer file={known.file} kept={kept} load={load} above={above} draw={draw} linkTo={linkTo} talk={talk} />;
}
