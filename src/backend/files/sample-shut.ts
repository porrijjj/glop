/** A folder that the system refuses to open, for tests. */
import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from './starting.ts';

const EVERYBODY = '*S-1-1-0';
function allow(...said: readonly string[]): void {
  const { status, stderr } = spawnSync('icacls', said, { encoding: 'utf8' });
  if (status !== 0) throw new Error(`Nobody could change who may open it: ${stderr}`);
}

/** Keeps everybody from looking into a folder, until what this gives is called. */
export function shut(root: string, folder: string): () => void {
  const place = join(root, folder);
  if (process.platform === 'win32') {
    allow(place, '/deny', `${EVERYBODY}:(RD)`);
    return () => {
      allow(place, '/remove:d', EVERYBODY);
    };
  }
  chmodSync(place, 0);
  return () => {
    chmodSync(place, 0o755);
  };
}
