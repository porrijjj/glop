/** What the Glopper behind the page has of the world outside: files from websites, and programs that nobody sees. */
import { spawn } from '#backend/calls/at-home.ts';
import { Outside } from '#backend/calls/libraries.ts';
import { get } from './get.ts';

/** What a program ends with that somebody stopped. */
const STOPPED = 130;

/** Nobody is at a terminal, so it gets no window and what it prints goes nowhere. `glopper tool` shows it once more. */
function runUnseen(program: string, args: readonly string[], { folder }: { readonly folder: string }): Promise<number> {
  const { promise, resolve, reject } = Promise.withResolvers<number>();
  spawn(program, args, { cwd: folder, stdio: 'ignore', windowsHide: true })
    .on('error', reject)
    .on('close', (code) => resolve(code ?? STOPPED));
  return promise;
}

export const website = new Outside({ get, run: runUnseen });
