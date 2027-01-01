/** Downloads newer versions of Glopper from its releases on GitHub. */
import { createHash } from 'node:crypto';
import { open, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { NsisUpdater } from 'electron-updater';
import { isThere } from './own-files.ts';

/** Where it looks. The build puts this file only into an app that gets installed, so no other one updates itself. */
const FROM = join(process.resourcesPath, 'app-update.yml');
export const isInstalled = (): Promise<boolean> => isThere(FROM);

/** Deletes what it has downloaded, in the folder that the same file names. */
export async function dropKept(): Promise<void> {
  const folder = /^updaterCacheDirName: ([\w-]+)$/mu.exec(await readFile(FROM, 'utf8'))?.[1];
  const local = process.env['LOCALAPPDATA'];
  if (folder !== undefined && local !== undefined)
    await rm(join(local, folder, 'pending'), { recursive: true, force: true });
}

/** Otherwise it would make an ID for this computer and tell it with every question. */
const NOBODY = '00000000-0000-0000-0000-000000000000';

export function updater(): NsisUpdater {
  const its = new NsisUpdater();
  Object.defineProperty(its, 'stagingUserIdPromise', { value: { value: Promise.resolve(NOBODY) } });
  its.logger = null;
  its.autoDownload = false; // it deletes the one before, which can be going in right then
  its.autoInstallOnAppQuit = false;
  its.disableWebInstaller = true;
  its.disableDifferentialDownload = true; // it would need the installer of this version, which nobody keeps
  return its;
}

/** A file, and the hash that the release says it has. */
export interface Download {
  readonly file: string;
  readonly sha512: string | undefined;
}

/** Whether it is still what was downloaded. That can be hours ago. */
export async function isWhole({ file, sha512 }: Download): Promise<boolean> {
  const hash = createHash('sha512');
  try {
    await pipeline((await open(file)).createReadStream(), hash);
  } catch {
    return false;
  }
  return hash.digest('base64') === sha512;
}
