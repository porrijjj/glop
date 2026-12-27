/**
 * The folder of whoever uses this computer, for what glopper keeps and writes there, such as the extensions you install
 * and the skills for agents. Only an installed glopper uses the real one. Any other is still being worked on and has
 * its own in its checkout, so it never changes what somebody really uses. GLOPPER_HOME names another one.
 */
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkout, commit } from './made.ts';

const named = process.env['GLOPPER_HOME'] ?? '';

function ours(): string {
  const folder = join(checkout, '.home');
  mkdirSync(folder, { recursive: true });
  return folder;
}

const usual = () => (commit === undefined ? ours() : homedir());
export const home = named === '' ? usual() : resolve(named);
// A glopper that is started from here can be in another folder
if (named !== '') process.env['GLOPPER_HOME'] = home;
