/** Measures one file with the code of its type. */
import { isUnread, measuredAt } from '#backend/files/content.ts';
import type { FileType } from '#backend/files/file-type.ts';
import { toLog } from '#backend/files/stumbled.ts';
import type { Measured, TypeCode } from '#backend/files/type-code.ts';

export interface Found {
  readonly mark: string;
  readonly type: FileType;
  readonly said: Measured;
}
/** A file that nobody has measured yet, as it was when Glopper last looked. */
export interface Unmeasured extends Omit<Found, 'said'> {
  readonly place: string;
  readonly size: number;
  readonly changed: number;
  readonly code: TypeCode;
}

/** One with nothing to say about it, or that its type stumbles over, has nothing measured. None when nobody can read it. `file` is its full path. */
export function found({ place, mark, type, code }: Unmeasured, file: string): Found | undefined {
  try {
    return { mark, type, said: measuredAt(file, code) ?? {} };
  } catch (error) {
    if (isUnread(error)) return undefined;
    toLog(place, error);
    return { mark, type, said: {} };
  }
}
