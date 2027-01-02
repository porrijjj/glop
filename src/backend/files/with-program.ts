/** A file with the program that opens it, which somebody can start. */
import { outsideFile } from '#backend/rules/files.ts';
import type { Change } from './change.ts';
import { WITH_PROGRAM } from './edition.ts';
import { placeOf, refuseUnlisted } from './file-at.ts';
import { needEdition } from './need-edition.ts';

/**
 * As a comment lists it. Nothing copies it, since the program opens it where it is, with all that lies around it. For one in the
 * project, the `/` says that its path starts there.
 */
export function withProgram(all: Change, file: string, program: string): { path: string; program: string } {
  const place = placeOf(all, file);
  refuseUnlisted(all, place);
  needEdition(all, WITH_PROGRAM);
  return { path: outsideFile(place) ? place : `/${place}`, program };
}
