/** Files that a comment shows where they lie in the project, since somebody can start them or what opens them. */
import type { Change } from './change.ts';
import { WITH_PROGRAM } from './edition.ts';
import { placeInside, refuseUnlisted } from './file-at.ts';
import { isStartable } from './file-type.ts';
import { needEdition } from './need-edition.ts';
import { NotSaved } from './write.ts';

/**
 * As a comment lists it. Nothing copies it, since it needs all that lies around it, and so does a program that opens it. So it has
 * to be in the project, and the `/` says that its path starts there.
 */
export function inPlace(all: Change, file: string, program?: string): { path: string; program?: string } {
  const inside = placeInside(all.root, file);
  if (inside === undefined)
    throw new NotSaved(`${file} is outside the project. Only a file inside the project can open with a program`);
  refuseUnlisted(all, inside);
  needEdition(all, WITH_PROGRAM);
  return { path: `/${inside}`, ...(program !== undefined && { program }) };
}

/** The same for one that somebody can start as it is. None for any other. */
export function startableAt(all: Change, file: string): { path: string } | undefined {
  const inside = placeInside(all.root, file);
  return inside !== undefined && isStartable(inside) ? inPlace(all, file) : undefined;
}
