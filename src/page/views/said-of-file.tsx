/** A comment on a file, the same beside it and in Activity, where it also names the file. */
import type { ComponentProps, ReactNode } from 'react';
import { saySpot } from '#page/viewer/spot-words.ts';
import { Said } from './said.tsx';

interface Props extends Omit<ComponentProps<typeof Said>, 'facts'> {
  /** Without it the comment stands beside its file, so there it says that the file isn't what it was. */
  name?: ReactNode;
  /** Where in the file it points. */
  where?: string | undefined;
}

export function SaidOfFile({ name, where, ...said }: Props) {
  const { file, state } = said.comment;
  const spot = where ?? saySpot(file?.spot);
  const facts = [
    ...(name === undefined ? [] : [{ id: 'file', value: name }]),
    ...(spot === undefined ? [] : [{ id: 'spot', value: spot, goesOn: true }]),
    ...(name === undefined && state ? [{ id: 'earlier', value: 'Previous file' }] : []),
  ];
  return <Said {...said} facts={facts} />;
}
