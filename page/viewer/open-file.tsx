import { use, type ComponentProps, type ReactNode } from 'react';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import { useAgain } from '#page/pieces/again.ts';
import { Drawn } from './drawn.tsx';
import { useLookOf } from './types.ts';

interface Props extends Omit<ComponentProps<typeof Drawn>, 'look' | 'type' | 'tries'> {
  type: FileTypeId;
  /** When nobody can show this type here, or not two of it as one, or its type says why it doesn't show this one. */
  otherwise: (refused?: string) => ReactNode;
}

/** Finds the type of the files, and lets it draw them. One that was cut off is opened anew. */
export function OpenFile({ type, otherwise, ...props }: Props) {
  const [file, other = {}] = props.files;
  const tries = [useAgain(file), useAgain(other)] as const;
  const look = use(useLookOf()(type));
  if (!look || (props.files.length === 2 && look.compares !== true)) return otherwise();
  const refused = look.refuses?.(file);
  if (refused !== undefined) return otherwise(refused);
  return <Drawn key={tries.map(({ again }) => again).join(' ')} tries={tries} look={look} type={type} {...props} />;
}
