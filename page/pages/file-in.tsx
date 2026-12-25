/** The viewer at one place of the page, with all that the page knows about its file. */
import type { ComponentProps } from 'react';
import { Viewer } from '#page/viewer/viewer.tsx';
import { useShown } from '#page/views/record.tsx';
import { useForViewer } from '#page/views/for-viewer.tsx';
import { useTalk } from './file-talk.tsx';
import { comparedOf, type Known } from './file-title-in.tsx';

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

function Plain({ known, ...place }: Props) {
  const shown = useShown()(known.names);
  return <Viewer {...comparedOf(known, shown, place.kept)} {...useForViewer(shown)} {...place} />;
}
