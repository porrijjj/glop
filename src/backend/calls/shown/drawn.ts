/** Where the page gets the code of an extension that draws something on it. */
import type { Drawing } from '#backend/files/drawn.ts';
import type { Given } from '#calls/call.ts';
import type { project } from '#calls/project.ts';
import { inAddress } from './address.ts';

type Drawn = Pick<Given<(typeof project)['gives']>['fileTypes'][number], 'drawn'>;

/** Its code has another address as soon as that is something else, or a browser would never load it again. */
export function drawnBy({ extension, drawing, page, style, missing }: Drawing): Drawn {
  if (page === undefined || missing.length > 0) return {};
  const at = (file: string) => `/drawn/${inAddress(extension, drawing, ...file.split('/'))}`;
  return { drawn: { by: extension, code: at(page), ...(style !== undefined && { style: at(style) }) } };
}
