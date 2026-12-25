/** A value of a property, as the extension that brings its kind draws it. */
import { Suspense, use, type ComponentType, type ReactNode } from 'react';
import { Guarded } from '#page/pieces/guarded.ts';
import { codeOf, type Drawn } from '#page/viewer/code.ts';
import { DrawnBy } from '#page/viewer/drawn-by.tsx';
import { tellFailure } from '#page/viewer/failures.ts';
import { DrawingContext } from '#page/viewer/types.ts';

/** What the code of a kind gets. */
export interface GivenValue {
  readonly value: string | number;
  /** What the property is called. */
  readonly name: string;
}
/** It draws the value on a line of text, or in a cell of a table. */
export type ValueCode = ComponentType<GivenValue>;

type Props = GivenValue & { readonly drawn: Drawn };

/** `instead` is what glop itself would show. It stands there until the code is loaded, and when that fails. */
export function DrawnValue({ instead, ...given }: Props & { readonly instead: ReactNode }) {
  const { drawn, name, value } = given;
  return (
    <Guarded of={value} instead={instead} onFail={(error) => tellFailure(`property ${name}`, drawn, error)}>
      <Suspense fallback={instead}>
        <Brought {...given} />
      </Suspense>
    </Guarded>
  );
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- whoever writes one follows what `for-extensions.ts` says
const kindIn = (code: unknown) => ({ Code: code as ValueCode });

function Brought({ drawn, name, value }: Props) {
  const drawing = use(DrawingContext);
  if (!drawing) return null;
  const { Code } = use(codeOf(drawn, drawing.load, kindIn));
  return (
    <DrawnBy extension={drawn.by}>
      <Code value={value} name={name} />
    </DrawnBy>
  );
}
