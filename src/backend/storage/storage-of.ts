/** Says what keeps the files of a project. Everybody gets it from here, so only this knows what there is to choose from. */
import { Disk } from './disk/disk.ts';
import type { Storage } from './storage.ts';

/** `folder` is where the project is on this computer. */
export const storageOf = (folder: string): Storage => new Disk(folder);
