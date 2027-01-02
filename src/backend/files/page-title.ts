/** The title that an HTML file gives itself, found as for a website. */
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { read } from '#calls/page-says.ts';
import type { Change } from './change.ts';
import { startOf } from './content.ts';

/** It is near the start, and a page with a whole game in it can be large. */
const START = 1 << 18;

/** `place` is from the folder of the project, or a full path. None as well while nobody knows yet. */
export function titleOf({ known }: Pick<Change, 'known'>, place: string): string | undefined {
  const file = isAbsolute(place) ? place : known.real(place);
  return typeof file === 'string' ? read(startOf(file, START).toString(), pathToFileURL(file)).title : undefined;
}
