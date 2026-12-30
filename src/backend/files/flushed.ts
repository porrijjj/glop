/** What has to be on the disk before a change goes on. That takes seconds while other programs use the disk. */
import { closeSync, fsync, openSync } from 'node:fs';
import { promisify } from 'node:util';

/** Waits until all of a file, given as its full path, is on the disk, while everything else goes on. */
export async function flush(file: string): Promise<void> {
  const open = openSync(file, 'r+');
  try {
    await promisify(fsync)(open);
  } finally {
    closeSync(open);
  }
}
