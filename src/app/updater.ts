/** Downloads newer versions of Glopper from its releases on GitHub. */
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { NsisUpdater } from 'electron-updater';

/** Where it looks. The build puts this file only into an app that gets installed, so no other one updates itself. */
export const FROM = join(process.resourcesPath, 'app-update.yml');

/** Where it keeps what it downloads, in the folder that the same file names. */
export function kept(): string | undefined {
  const folder = /^updaterCacheDirName: ([\w-]+)$/mu.exec(readFileSync(FROM, 'utf8'))?.[1];
  const local = process.env['LOCALAPPDATA'];
  return folder === undefined || local === undefined ? undefined : join(local, folder, 'pending');
}

/** Otherwise it would make an ID for this computer and tell it with every question. */
const NOBODY = '00000000-0000-0000-0000-000000000000';

export function updater(): NsisUpdater {
  const its = new NsisUpdater();
  Object.defineProperty(its, 'stagingUserIdPromise', { value: { value: Promise.resolve(NOBODY) } });
  its.logger = null;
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
    await pipeline(createReadStream(file), hash);
  } catch {
    return false;
  }
  return hash.digest('base64') === sha512;
}
