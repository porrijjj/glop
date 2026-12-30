/** Every saved file of a project of a test, sorted by what it is about. */
import { onDisk } from '#backend/storage/disk/at-once.ts';
import { type Files, type Outline, outline } from './look.ts';

export interface Project {
  readonly files: Files;
  readonly found: Outline;
}

export function lookAt(root: string): Project {
  const files = onDisk(root);
  return { files, found: outline(files) };
}
