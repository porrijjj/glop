/** The text of a saved file, and back. */
import { z } from 'zod';

/** Nobody can use this file. The message says why, in a line for each reason. */
export class Unreadable extends Error {
  override name = 'Unreadable';
}

const CONFLICT = /^(?:<{7}|={7}|>{7})(?: |$)/mu;

function checked<Of>(format: z.ZodType<Of>, value: unknown): Of {
  const { data, error } = format.safeParse(value);
  if (error)
    throw new Unreadable(
      error.issues.map(({ path, message }) => (path.length > 0 ? `${path.join('.')}: ${message}` : message)).join('\n'),
    );
  return data;
}

export function read<Of>(format: z.ZodType<Of>, content: string): Of {
  if (CONFLICT.test(content)) throw new Unreadable('Git left a conflict in it, so keep one of both sides');
  let value: unknown;
  try {
    value = JSON.parse(content.replace(/^\u{FEFF}/u, ''));
  } catch {
    throw new Unreadable('it is not JSON');
  }
  return checked(format, value);
}

/** Refuses what could not be read again, such as NaN, which JSON has no word for. */
export const written = <Of>(format: z.ZodType<Of>, value: Of): string =>
  `${JSON.stringify(checked(format, value), undefined, 2)}\n`;

/** The same with an empty line between two fields. Without it, Git can't merge a change of one with a change of the next. */
export function writtenApart<Of extends object>(format: z.ZodType<Of>, value: Of): string {
  const fields = Object.entries(checked(format, value)).map(([key, one]) =>
    `${JSON.stringify(key)}: ${JSON.stringify(one, undefined, 2)}`.replaceAll('\n', '\n  '),
  );
  return `{\n  ${fields.join(',\n\n  ')}\n}\n`;
}
