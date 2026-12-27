/** A value of a property, as the extension that brings its kind draws it. */
import { Suspense, type ComponentType, type ReactNode } from 'react';
import { Guarded } from '#page/pieces/guarded.ts';
import { Brought } from '#page/viewer/brought.tsx';
import type { Drawn } from '#page/viewer/code.ts';
import { tellFailure } from '#page/viewer/failures.ts';

/** What the code of a kind gets. */
export interface GivenValue {
  readonly value: string | number;
  /** What the property is called. */
  readonly name: string;
}
/** It draws the value on a line of text, or in a cell of a table. */
export type ValueCode = ComponentType<GivenValue>;

type Props = GivenValue & { readonly drawn: Drawn };

/** `instead` is what Glopper itself would show. It stands there until the code is loaded, and when that fails. */
export function DrawnValue({ instead, drawn, ...given }: Props & { readonly instead: ReactNode }) {
  const { name, value } = given;
  return (
    <Guarded
      key={drawn.code}
      of={value}
      instead={instead}
      onFail={(error) => tellFailure(`property ${name}`, drawn, error)}
    >
      <Suspense fallback={instead}>
        <Brought<GivenValue> drawn={drawn} given={given} />
      </Suspense>
    </Guarded>
  );
}
