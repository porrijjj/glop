/** Measures one file with the code of its type. */
import { closeSync, fstatSync, openSync } from 'node:fs';
import { contentOf } from '#backend/files/content.ts';
import type { Folders } from '#backend/files/folders.ts';
import type { FileType } from '#backend/files/file-type.ts';
import { toLog } from '#backend/files/stumbled.ts';
import { type Measured, measureWith, type TypeCode } from '#backend/files/type-code.ts';

export type Known = [place: string, size: number, changed: number, mark: string];

interface By {
  readonly type: FileType;
  readonly code: TypeCode;
}
export interface Found extends Pick<By, 'type'> {
  readonly mark: string;
  readonly said: Measured;
}

/** One with nothing to say about it, or that its type stumbles over, has nothing measured. None when nobody can read it, or when it is another file by now. */
export function found(folders: Folders, [place, size, changed, mark]: Known, { type, code }: By): Found | undefined {
  let file: number;
  try {
    file = openSync(folders.file(place) ?? '', 'r');
  } catch {
    return undefined;
  }
  try {
    const isSame = () => {
      const now = fstatSync(file);
      return now.size === size && now.mtimeMs === changed;
    };
    const said = isSame() ? (measureWith(code, contentOf(file, size)) ?? {}) : {};
    return isSame() ? { mark, type, said } : undefined;
  } catch (error) {
    if (error instanceof Error && 'errno' in error) return undefined;
    toLog(place, error);
    return { mark, type, said: {} };
  } finally {
    closeSync(file);
  }
}
