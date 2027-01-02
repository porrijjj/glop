/** What starts the program of a file. */
import { createContext, use } from 'react';
import type { Cover } from '#calls/shapes/files.ts';

/** None in a browser, where nothing can be started. */
export const ProgramStartContext = createContext<((file: { url: string; program: string }) => void) | null>(null);

/** Gives what the button of this one does. None when it has no program, or nobody can start that here. */
export function useProgramStart(): (file: Pick<Cover, 'url' | 'program' | 'state'>) => (() => void) | undefined {
  const start = use(ProgramStartContext);
  return ({ url, program, state }) =>
    start && url !== undefined && program !== undefined && !state ? () => start({ url, program }) : undefined;
}
