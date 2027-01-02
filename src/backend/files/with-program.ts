/** A file with the program that opens it, which somebody can start. */
import type { Change } from './change.ts';
import { WITH_PROGRAM } from './edition.ts';
import { placeInside, refuseUnlisted } from './file-at.ts';
import { needEdition } from './need-edition.ts';
import { NotSaved } from './write.ts';

/**
 * As a comment lists it. Nothing copies it, since the program opens it where it is, with all that lies around it. So it has to be
 * in the project, and the `/` says that its path starts there.
 */
export function withProgram(all: Change, file: string, program: string): { path: string; program: string } {
  const inside = placeInside(all.root, file);
  if (inside === undefined)
    throw new NotSaved(`${file} is outside the project. Only a file inside the project can open with a program`);
  refuseUnlisted(all, inside);
  needEdition(all, WITH_PROGRAM);
  return { path: `/${inside}`, program };
}
