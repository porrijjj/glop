/**
 * What a glop knows besides itself, while we work on it. GLOP_HOME names another folder than your own for what glop keeps on
 * this computer, such as the extensions you install. There is one page for each, so a checkout can have its own beside those
 * of others.
 */
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { findFileTypes, OWN } from '#backend/extensions/file-types.ts';
import { findExtensions } from '#backend/extensions/installed.ts';

const named = process.env['GLOP_HOME'] ?? '';
export const home = named === '' ? homedir() : resolve(named);
// A glop that is started from here can be in another folder
if (named !== '') process.env['GLOP_HOME'] = home;

export async function finds() {
  const [types, extensions] = [await findFileTypes(OWN), findExtensions(home)];
  return () => ({ extensions: extensions(), types });
}
