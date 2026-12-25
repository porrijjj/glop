import { use, type ComponentProps, type ReactNode } from 'react';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { Drawn } from './drawn.tsx';
import { lookOf } from './types.ts';

interface Props extends Omit<ComponentProps<typeof Drawn>, 'look' | 'type'> {
  type: FileTypeId;
  /** When nobody can show this type here. */
  otherwise: ReactNode;
}

/** Finds the type of a file, and lets it draw the file. */
export function OpenFile({ type, otherwise, ...props }: Props) {
  const look = use(lookOf(type));
  return look ? <Drawn look={look} type={type} {...props} /> : otherwise;
}
