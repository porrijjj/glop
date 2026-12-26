/** A view as whoever brings it draws it. */
import { Suspense, type ReactNode } from 'react';
import type { View } from '#page/data/views.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { Says } from '#page/pieces/says.tsx';
import { Brought } from '#page/viewer/brought.tsx';
import { tellFailure } from '#page/viewer/failures.ts';
import { OWN_VIEWS } from './own-views.ts';
import type { GivenAlone, GivenView } from './view-code.ts';

const failed = <Says>Could not display this view.</Says>;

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
  <Watched view={view} of={view} given={given} />
);

interface Props {
  view: View;
  /** What it shows. After it failed, something else is a reason to try it again. */
  of: unknown;
  given: GivenAlone;
  /** One of glop, which has no code from an extension. */
  children?: ReactNode;
}

function Watched({ view: { id, name, drawn }, of, given, children }: Props) {
  return (
    <Guarded key={id} of={of} instead={failed} onFail={(error) => drawn && tellFailure(`view ${name}`, drawn, error)}>
      {drawn ? (
        <Suspense fallback={null}>
          <Brought drawn={drawn} given={given} />
        </Suspense>
      ) : (
        (children ?? failed)
      )}
    </Guarded>
  );
}
