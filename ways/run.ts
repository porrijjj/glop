/** Starts a program for somebody and waits for it. */
import { spawn } from '#backend/calls/at-home.ts';

interface Options {
  /** Where it runs. */
  readonly folder: string;
  /** What it prints is no answer, so it goes where messages go. */
  readonly isAside: boolean;
}

/** What a shell says of a program that somebody stopped. */
const STOPPED = 130;

/** Whoever stops it with the keyboard stops the program, and this one only says how that ended. */
const wait = () => {};

/** It has the terminal to itself. Gives how it ended, where 0 means that it worked. */
export function run(program: string, args: readonly string[], { folder, isAside }: Options): Promise<number> {
  const { promise, resolve, reject } = Promise.withResolvers<number>();
  process.on('SIGINT', wait);
  spawn(program, args, { cwd: folder, stdio: ['inherit', isAside ? 'pipe' : 'inherit', 'inherit'] })
    .on('error', (error) => {
      process.off('SIGINT', wait);
      reject(error);
    })
    .on('close', (code) => {
      process.off('SIGINT', wait);
      resolve(code ?? STOPPED);
    })
    .stdout?.pipe(process.stderr, { end: false });
  return promise;
}
