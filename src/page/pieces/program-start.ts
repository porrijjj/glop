/** What starts a file, or the program that opens it. */
import { createContext, use } from 'react';
import type { Cover } from '#calls/shapes/files.ts';

export interface Pressed {
  readonly url: string;
  readonly name: string;
  /** None when it is a program itself. */
  readonly program?: string;
}

/** None in a browser, where nothing can be started. */
export const ProgramStartContext = createContext<((file: Pressed) => void) | null>(null);

type Known = Pick<Cover, 'url' | 'name' | 'program' | 'starts' | 'state'>;

/** Gives what the button of this one does. None when there is nothing to start, or nobody can start that here. */
export function useProgramStart(): (file: Known) => (() => void) | undefined {
  const start = use(ProgramStartContext);
  return ({ url, name, program, starts = false, state }) =>
    start && url !== undefined && (starts || program !== undefined) && !state
      ? () => start({ url, name, ...(program !== undefined && { program }) })
      : undefined;
}
