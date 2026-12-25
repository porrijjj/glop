import { use, type ComponentProps, type ReactNode } from 'react';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { Drawn } from './drawn.tsx';
import { lookOf } from './types.ts';

interface Props extends Omit<ComponentProps<typeof Drawn>, 'look' | 'type'> {
  type: FileTypeId;
  /** When nobody can show this type here, or not two of it as one. */
  otherwise: ReactNode;
}

/** Finds the type of the files, and lets it draw them. */
export function OpenFile({ type, otherwise, ...props }: Props) {
  const look = use(lookOf(type));
  if (!look || (props.files.length === 2 && look.compares !== true)) return otherwise;
  return <Drawn look={look} type={type} {...props} />;
}
