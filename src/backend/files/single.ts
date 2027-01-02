/** A single file that somebody shows with a record, together with the others that it needs to be shown. */
import { isAbsolute, parse, posix } from 'node:path';
import type { Change } from './change.ts';
import { anyFileAt } from './file-at.ts';
import { goesThroughStages, type SavedRecord as Saved } from './read.ts';
import { ownFile } from './staged-files.ts';

export interface Single {
  /** From the folder of the project, or a full path when it lies outside. */
  readonly place: string;
  /**
   * Where those have to be that come along: in the folder of the record for one of its own files, and anywhere in the project for
   * another one. Outside of the project that is only the folder of the file, since nobody knows what else is around it.
   */
  readonly folder: string;
}

export function singleFrom(saved: Saved, called: string, all: Change): Single {
  const own = goesThroughStages(saved) ? ownFile(saved, called, all) : undefined;
  if (own && goesThroughStages(saved)) {
    const { folder = '' } = saved;
    return { place: posix.join(folder, own.path), folder };
  }
  const place = anyFileAt(all, called);
  if (!isAbsolute(place)) return { place, folder: '' };
  const full = place.replaceAll('\\', '/');
  return { place: full, folder: posix.dirname(full) };
}

/** Like a folder that somebody names: one file opens, and the others are with it. */
export interface WithOthers {
  readonly place: string;
  readonly opens: string;
  readonly others: readonly string[];
  /** What the folder of its copy is called. That never says the name of one on this computer. */
  readonly as: string;
}

/** The last folder that all of these are in. */
function sharedBy([first = '', ...others]: readonly string[]): string {
  const names = first.split('/').slice(0, -1);
  const apart = names.findIndex((_, at) => {
    const start = `${names.slice(0, at + 1).join('/')}/`;
    return others.some((one) => !one.startsWith(start));
  });
  return names.slice(0, apart < 0 ? names.length : apart).join('/');
}

export function withOthers(opens: string, others: readonly string[]): WithOthers {
  const place = sharedBy([opens, ...others]);
  const from = (file: string) => (place === '' ? file : file.slice(place.length + 1));
  const { base, name } = parse(opens);
  return { place, opens: from(opens), others: others.map(from), as: name.replace(/[ .]+$/u, '') || base };
}
