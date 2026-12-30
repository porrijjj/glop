import type { Change } from './change.ts';
import type { Fingerprints } from './fingerprints.ts';
import { Line } from './line.ts';
import { Disk } from '#backend/storage/disk/disk.ts';
import { change } from './save.ts';

/** Saves a change to a project of a test that nobody else changes, so nobody has to stand in line. */
export const changeAlone = <Of>(root: string, work: (all: Change) => Of, fingerprints?: Fingerprints): Promise<Of> =>
  change({ root, asks: new Disk(root) }, work, new Line(root), { fingerprints });
