/** A view as whoever brings it draws it. */
import { Suspense } from 'react';
import type { View } from '#page/data/views.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { Says } from '#page/pieces/says.tsx';
import { Brought } from '#page/viewer/brought.tsx';
import { tellFailure } from '#page/viewer/failures.ts';
import { OWN_VIEWS } from './own-views.ts';
import type { GivenView } from './view-code.ts';

const failed = <Says>This view can’t be shown.</Says>;

export function DrawnView({ view, ...given }: GivenView & { view: View }) {
  const { id, name, drawn } = view;
  const { [id]: Own } = OWN_VIEWS;
  return (
    <Guarded
      key={id}
      of={given.list.found}
      instead={failed}
      onFail={(error) => drawn && tellFailure(`view ${name}`, drawn, error)}
    >
      {Own && <Own {...given} />}
      {drawn && (
        <Suspense fallback={null}>
          <Brought drawn={drawn} given={given} />
        </Suspense>
      )}
      {!Own && !drawn && failed}
    </Guarded>
  );
}
