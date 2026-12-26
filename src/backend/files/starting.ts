/**
 * The only file that starts other programs. Windows looks for one in the current folder first, so a project from somebody
 * else could bring its own `git.exe`. This says that it must not, also to every program that is started from here.
 */
import { spawn, spawnSync } from 'node:child_process';

process.env['NoDefaultCurrentDirectoryInExePath'] = '1';

export { spawn, spawnSync };
