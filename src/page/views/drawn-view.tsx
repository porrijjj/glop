/** A view as whoever brings it draws it. */
import { Suspense, type ReactNode } from 'react';
import type { View } from '#page/data/views.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { SaysInMiddle } from '#page/pieces/middle.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Brought } from '#page/viewer/brought.tsx';
import { tellFailure } from '#page/viewer/failures.ts';
import { OWN_VIEWS } from './own-views.ts';
import type { GivenAlone, GivenView } from './view-code.ts';

const FAILED = 'Could not display this view.';
const failed = <Says>{FAILED}</Says>;

export function DrawnView({ view, ...given }: GivenView & { view: View }) {
  const { [view.id]: Own } = OWN_VIEWS;
  return (
    <Watched view={view} of={given.list.found} given={given}>
      {Own && <Own {...given} />}
    </Watched>
  );
}

/** One without records, which only extensions bring. */
export const DrawnAlone = ({ view, ...given }: GivenAlone & { view: View }) => (
  <Watched view={view} of={view} given={given} instead={<SaysInMiddle says={FAILED} />} />
);

interface Props {
  view: View;
  /** What it shows. After it failed, something else is a reason to try it again. */
  of: unknown;
  given: GivenAlone;
  /** One of Glopper, which has no code from an extension. */
  children?: ReactNode;
  /** What it says when it can't be shown. */
  instead?: ReactNode;
}

function Watched({ view: { id, name, drawn }, of, given, children, instead = failed }: Props) {
  return (
    <Guarded
      key={`${id} ${drawn?.code}`}
      of={of}
      instead={instead}
      onFail={(error) => drawn && tellFailure(`view ${name}`, drawn, error, true)}
    >
      {drawn ? (
        <Suspense fallback={null}>
          <Brought drawn={drawn} given={given} />
        </Suspense>
      ) : (
        (children ?? instead)
      )}
    </Guarded>
  );
}
