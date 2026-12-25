/** The text of a saved file, and back. */
import type { z } from 'zod';

/** What a kind of file has to say. */
export type Format<Of> = z.ZodType<Of>;

/** Nobody can use this file. The message says why, in a line for each reason. */
export class Unreadable extends Error {
  override name = 'Unreadable';
}

const CONFLICT = /^(?:<{7}|={7}|>{7})(?: |$)/mu;

/** One line for each reason. */
const reasons = ({ issues }: z.ZodError) =>
  issues.map(({ path, message }) => (path.length > 0 ? `${path.join('.')}: ${message}` : message)).join('\n');

function checked<Of>(format: z.ZodType<Of>, value: unknown): Of {
  const { data, error } = format.safeParse(value);
  if (error) throw new Unreadable(reasons(error));
  return data;
}

/** What a file says in any form. */
export function parsed(content: string): unknown {
  if (CONFLICT.test(content)) throw new Unreadable('Git left a conflict in it, so keep one of both sides');
  try {
    return JSON.parse(content.replace(/^\u{FEFF}/u, ''));
  } catch {
    throw new Unreadable('it is not JSON');
  }
}

/** Only a newer glop writes this number, whatever else is in the file. */
function refuseNewer(value: unknown): void {
  if (typeof value === 'object' && value !== null && 'format' in value)
    throw new Unreadable(`it has format ${JSON.stringify(value.format)}, which this glop doesn't know, so update glop`);
}

/**
 * What a file says. A rule between two fields only goes to `broken`, because Git can put two changes that were right into one
 * file that breaks it. Nobody could correct that with glop if the file could not be read.
 */
export function read<Of>(format: z.ZodType<Of>, content: string, broken: (why: string) => void): Of {
  const value = parsed(content);
  refuseNewer(value);
  const { data, error } = format.safeParse(value);
  if (!error) return data;
  if (error.issues.some((one) => one.code !== 'custom')) throw new Unreadable(reasons(error));
  broken(reasons(error));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- every field has its form, and no format changes a value
  return value as Of;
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
