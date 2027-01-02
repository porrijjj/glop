/** What this computer knows of the folders outside of projects. */
import { z } from 'zod';
import { realPath } from './real-path.ts';

export const known = z.strictObject({
  /** The folder of the project. */
  project: z.string().min(1),
  /** What that calls the other one. */
  name: z.string().min(1),
  folder: z.string().min(1),
});
/** One that a project has, whatever that is. */
export type OutsideFolder = Readonly<Pick<z.infer<typeof known>, 'name' | 'folder'>>;
export type KnownOutside = Readonly<z.infer<typeof known>>;

/** Where a folder really is, or as somebody wrote it while nobody can tell. */
export function reallyAt(folder: string): string {
  try {
    return realPath(folder);
  } catch {
    return folder;
  }
}

/** Those of the project in this folder. */
export function outsideOf(all: readonly KnownOutside[], root: string): readonly OutsideFolder[] {
  const project = all.length === 0 ? root : reallyAt(root);
  return all.filter((one) => one.project === project);
}
