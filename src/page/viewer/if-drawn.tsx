/** Whatever draws files, as soon as its code is there. */
import { Suspense, type ReactNode } from 'react';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { tellFailure } from './failures.ts';
import { useDrawn } from './types.ts';

interface Props {
  type: FileTypeId;
  /** Until it is there. */
  before?: ReactNode;
  /** When its code can't be loaded or fails, until there is another one. */
  instead: ReactNode;
  children: ReactNode;
}

export function IfDrawn({ type, before, instead, children }: Props) {
  const drawn = useDrawn(type);
  return (
    <Guarded
      of={drawn?.code}
      instead={instead}
      onFail={(error) => drawn && tellFailure(`file type ${type}`, drawn, error)}
    >
      <Suspense fallback={before}>{children}</Suspense>
    </Guarded>
  );
}
