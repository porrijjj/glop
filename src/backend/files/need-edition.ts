/** Gives a project a newer edition with the first thing that an older Glopper couldn't read, and never before. */
import type { Change } from './change.ts';
import { newlyNeeded, type WITH_NEEDED } from './edition.ts';
import * as formats from './formats.ts';
import { PROJECT } from './places.ts';

export const needEdition = (all: Change, edition: typeof WITH_NEEDED): void => {
  all.edit(formats.project, PROJECT, (now) => (now.edition >= edition ? now : { ...now, edition }));
};

/** The release that everybody in the project needs because of this change. None when they can go on with theirs. */
export function neededSince({ writes }: Pick<Change, 'writes'>): string | undefined {
  const write = writes.find(({ place }) => place === PROJECT);
  return write?.before && newlyNeeded(write.before.toString(), write.content);
}
