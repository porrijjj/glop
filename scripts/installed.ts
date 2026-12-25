/**
 * What a glop knows besides itself, while we work on it. Until extensions can be installed, GLOP_AREAS names the area files.
 * GLOP_HOME names another folder than your own for what glop remembers on this computer. There is one page for each, so a
 * checkout can have its own beside those of others.
 */
import { homedir } from 'node:os';
import { delimiter, resolve } from 'node:path';
import { findFileTypes, OWN } from '#backend/extensions/file-types.ts';
import { readArea } from './convert/old.ts';

/** Gives the paths in a variable. One that is started from here can be in another folder, so they are whole from now on. */
function pathsIn(name: string): readonly string[] {
  const paths = (process.env[name] ?? '')
    .split(delimiter)
    .filter((one) => one !== '')
    .map((one) => resolve(one));
  process.env[name] = paths.join(delimiter);
  return paths;
}

export const [home = homedir()] = pathsIn('GLOP_HOME');

export async function installed() {
  return { areas: pathsIn('GLOP_AREAS').map(readArea), types: await findFileTypes(OWN) };
}
