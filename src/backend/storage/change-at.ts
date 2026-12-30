/** Changes a project where it is kept. */
import type { Line } from '#backend/files/line.ts';
import { change, type Options, type Work } from '#backend/files/save.ts';
import { storageOf } from './storage-of.ts';

/** The same as `change`, for the project in this folder. */
export const changeAt = <Of>(folder: string, work: Work<Of>, line: Line, options?: Options): Promise<Of> =>
  change({ root: folder, asks: storageOf(folder) }, work, line, options);
