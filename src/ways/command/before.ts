/** What stands before the words that go to somebody else as they are, such as a tool. Only that is for Glopper. */
import { resolve } from 'node:path';
import { projectFrom } from '#backend/calls/around.ts';
import { Mistyped } from './mistyped.ts';

const PROJECT = '--project';

/** `folder` is where somebody is, or the project that they name instead. */
export function before(argv: readonly string[], folder: string): { rest: readonly string[]; folder: string } {
  const [first = '', ...rest] = argv;
  if (first !== PROJECT && !first.startsWith(`${PROJECT}=`)) return { rest: argv, folder };
  const named = first === PROJECT ? rest.shift() : first.slice(PROJECT.length + 1);
  if (named === undefined || named === '' || named.startsWith('--'))
    throw new Mistyped(`${PROJECT} requires a value. See glopper help tool`);
  const project = resolve(folder, named);
  projectFrom(folder, project); // refuses one that isn't there
  return { rest, folder: project };
}
