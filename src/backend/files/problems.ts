/** Collects what is wrong with saved files, so one of them never hides another. */
import { type Format, readUsable, Unreadable } from './json.ts';
import type { Files } from './look.ts';
import { type NotRead, whyNoFile } from './shut.ts';
import type { LeftOut } from './without-wrong.ts';

export type { LeftOut };

export interface Problem {
  /** The file or folder that has to be corrected. */
  readonly place: string;
  readonly why: string;
  /** Nobody could read it, so what it says is missing from everything else. */
  readonly isLost?: true;
}

export const notOpen = (code: string): string => whyNoFile(code) ?? `could not be opened (${code})`;

/** For whoever wants to read a file that nobody can read now, with the code that says why. */
export const unread = (place: string, code: string): Error =>
  Object.assign(new Error(`${place} can't be read (${code})`), { code });

/** The text of a file by what is in it. Fails when nobody could read that. */
export function readFrom(place: string, content: Buffer | NotRead): string {
  if ('code' in content) throw unread(place, content.code);
  return content.toString();
}

export class Problems {
  readonly all: Problem[] = [];

  add(place: string, why: string): void {
    this.all.push({ place, why });
  }

  lose(place: string, why: string): void {
    this.all.push({ place, why, isLost: true });
  }

  get lost(): readonly Problem[] {
    return this.all.filter((one) => one.isLost === true);
  }

  /** What a file says, or nothing when nobody can use it before it is corrected. `leaves` hears of each wrong value that isn't in it. */
  read<Of>(
    format: Format<Of>,
    files: Pick<Files, 'text'>,
    place: string,
    leaves?: (one: LeftOut) => void,
  ): Of | undefined {
    try {
      const broken = (why: string) => {
        this.add(place, why);
      };
      return readUsable(format, files.text(place), broken, leaves);
    } catch (error) {
      if (error instanceof Unreadable) this.lose(place, error.message);
      else if (error instanceof Error && 'code' in error)
        this.lose(place, error.code === 'ENOENT' ? 'file is missing' : notOpen(String(error.code)));
      else throw error;
      return undefined;
    }
  }

  /** Those with an ID of their own. Two with the same ID are both wrong, since nobody knows which one is meant. */
  apart(found: ReadonlyMap<string, readonly string[]>): Map<string, string> {
    const only = new Map<string, string>();
    for (const [id, [first = '', ...others]] of found) {
      if (others.length === 0) only.set(id, first);
      else
        for (const place of [first, ...others])
          this.lose(
            place,
            `duplicate ID also used by ${[first, ...others].filter((one) => one !== place).join(' and ')}`,
          );
    }
    return only;
  }
}
