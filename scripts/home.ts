/**
 * The folder of whoever uses this computer. GLOP_HOME names another one, for what glop keeps and writes there, such as the
 * extensions you install and the skills for agents.
 */
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const named = process.env['GLOP_HOME'] ?? '';
export const home = named === '' ? homedir() : resolve(named);
// A glop that is started from here can be in another folder
if (named !== '') process.env['GLOP_HOME'] = home;
