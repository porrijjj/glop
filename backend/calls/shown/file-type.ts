/** What the page knows of a type of file. */
import type { FileType } from '#backend/files/file-type.ts';
import type { Given } from '#calls/call.ts';
import type { project } from '#calls/project.ts';
import { inAddress } from './address.ts';

type Shown = Given<(typeof project)['gives']>['fileTypes'][number];

/** Its code has another address as soon as that is something else, or a browser would never load it again. None draws one that is `wrong`. */
export function fileTypeOf(type: FileType, wrong: ReadonlySet<string>): Shown {
  const { id, name, icon, extension, drawing, page, style, missing } = type;
  const at = (file: string) => `/types/${inAddress(extension, drawing, ...file.split('/'))}`;
  const drawn = page !== undefined &&
    missing.length === 0 &&
    !wrong.has(id) && {
      drawn: { by: extension, code: at(page), ...(style !== undefined && { style: at(style) }) },
    };
  return { id, name, icon, ...drawn };
}
