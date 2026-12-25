/** A view as whoever brings it draws it. */
import { Suspense, use } from 'react';
import type { View } from '#page/data/views.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { Says } from '#page/pieces/says.tsx';
import { codeOf } from '#page/viewer/code.ts';
import { DrawnBy } from '#page/viewer/drawn-by.tsx';
import { tellFailure } from '#page/viewer/failures.ts';
import { DrawingContext } from '#page/viewer/types.ts';
import { OWN_VIEWS } from './own-views.ts';
import type { GivenView, ViewCode } from './view-code.ts';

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

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- whoever writes one follows what `for-extensions.ts` says
const viewIn = (code: unknown) => ({ Code: code as ViewCode });

/** One that an extension brings. Its code is loaded once somebody looks at it. */
function Brought({ drawn, given }: { drawn: NonNullable<View['drawn']>; given: GivenView }) {
  const drawing = use(DrawingContext);
  if (!drawing) return null;
  const { Code } = use(codeOf(drawn, drawing.load, viewIn));
  return (
    <DrawnBy extension={drawn.by}>
      <Code {...given} />
    </DrawnBy>
  );
}
