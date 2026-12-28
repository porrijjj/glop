/** The text of a saved file, and back. */
import type { z } from 'zod';
import { inWords, reasons } from './reasons.ts';
import { isAlone, type LeftOut, valueAt, withoutWrong } from './without-wrong.ts';

/** What a kind of file has to say. */
export interface Format<Of> {
  /** How this Glopper reads it, which the file says first, as its `format`. None to read what a file says in any. */
  readonly number?: number;
  readonly says: z.ZodType<Of>;
}
/** One that says it. */
export const saved = <Of>(number: number, says: Of) => ({ number, says });

/** Nobody can use this file. The message says why, in a line for each reason. */
export class Unreadable extends Error {
  override name = 'Unreadable';
  /**
   * Set when another Glopper saved it, or can have done so since it says no format. Then it can be fine, so nobody
   * should delete it.
   */
  readonly format: 'newer' | 'older' | 'none' | undefined;

  constructor(message: string, { format, ...options }: ErrorOptions & { readonly format?: Unreadable['format'] } = {}) {
    super(message, options);
    this.format = format;
  }
}

const CONFLICT = /^(?:<{7}|={7}|>{7})(?: |$)/mu;

/** With its number first. */
function checked<Of>({ number, says }: Format<Of>, value: unknown): Of {
  const { data, error } = says.safeParse(value, { error: inWords });
  if (error) throw new Unreadable(reasons(error));
  return number === undefined ? data : Object.assign({ format: number }, data);
}

/** What a file says in any form. */
export function parsed(content: string): unknown {
  if (CONFLICT.test(content))
    throw new Unreadable('contains Git merge conflict markers; resolve the conflict and keep one side');
  try {
    return JSON.parse(content.replace(/^\u{FEFF}/u, ''));
  } catch {
    throw new Unreadable('not valid JSON');
  }
}

/** Takes the number off what a file says. Another one is refused before anybody looks at the rest, which then only seems to be wrong. */
export function withoutNumber(value: unknown, number: number): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const { format, ...rest } = value as { readonly format?: unknown };
  if (format === number) return rest;
  if (format === undefined) throw new Unreadable(`missing format; expected format ${number}`, { format: 'none' });
  if (typeof format !== 'number' || !Number.isInteger(format)) throw new Unreadable('format must be a whole number');
  throw new Unreadable(
    format > number
      ? 'requires a newer version of Glopper; update Glopper'
      : 'uses an older format that this version of Glopper cannot read',
    { format: format > number ? 'newer' : 'older' },
  );
}

/**
 * What a file says, as somebody wrote it. A rule between two fields only goes to `broken`, because Git can put two changes
 * that were right into one file that breaks it. Nobody could correct that with Glopper if the file could not be read. A value
 * that is wrong by itself does the same here, so only a change of the file may start with this.
 */
export function read<Of>({ number, says }: Format<Of>, content: string, broken: (why: string) => void): Of {
  const said = parsed(content);
  const value = number === undefined ? said : withoutNumber(said, number);
  const { data, error } = says.safeParse(value, { error: inWords });
  if (!error) return data;
  if (error.issues.some((one) => one.code !== 'custom')) throw new Unreadable(reasons(error));
  broken(reasons(error));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- every field has its form, and no format changes a value
  return value as Of;
}

/**
 * The same without the values that are wrong by themselves, for whoever uses what the file says. Whoever writes any of that
 * into another file has to name what `leaves` was told of.
 */
export function readUsable<Of>(
  format: Format<Of>,
  content: string,
  broken: (why: string) => void,
  leaves: (one: LeftOut) => void = () => {},
): Of {
  let why: string | undefined;
  const said = read(format, content, (one) => {
    why = one;
  });
  if (why === undefined) return said;
  const { value: usable, leftOut } = withoutWrong(format.says, said);
  if (usable === undefined) throw new Unreadable(why);
  broken(why);
  leftOut.forEach(leaves);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it has the form still, as `withoutWrong` looks at each step
  return usable as Of;
}

/**
 * The text of a file for a copy, without the values that are wrong by themselves. It is the same when there are none, and when
 * nobody can read it. None when nothing is left without them.
 */
export function usableText<Of>(
  format: Format<Of>,
  content: string,
  leaves: (one: LeftOut) => void,
): string | undefined {
  let said: Of;
  try {
    said = read(format, content, () => {});
  } catch (error) {
    if (error instanceof Unreadable) return content;
    throw error;
  }
  const { value, leftOut } = withoutWrong(format.says, said);
  leftOut.forEach(leaves);
  if (leftOut.length === 0 || value === undefined) return leftOut.length === 0 ? content : undefined;
  return `${JSON.stringify(Object.assign({ format: format.number }, value), undefined, 2)}\n`;
}

/** Refuses what could not be read again, such as NaN, which JSON has no word for. */
export const written = <Of>(format: Format<Of>, value: Of): string =>
  `${JSON.stringify(checked(format, value), undefined, 2)}\n`;

type Issue = z.core.$ZodIssue;

/** What a value breaks, without where in a list that is, since a change can move it. A rule between fields is broken whatever they say. */
const brokenBy = (value: unknown, issue: Issue): string =>
  JSON.stringify([
    issue.path.filter((key) => typeof key !== 'number'),
    issue.message,
    ...(isAlone(issue) ? [valueAt(value, issue.path)] : []),
  ]);

/** Refuses a value that a change made wrong. What was wrong before stays, whatever else changes, and the form always has to be right. */
function checkedAfter<Of>(format: Format<Of>, before: Of, value: Of): Of {
  const { error } = format.says.safeParse(value, { error: inWords });
  if (!error || error.issues.some(({ code }) => code !== 'custom')) return checked(format, value);
  const there = (format.says.safeParse(before, { error: inWords }).error?.issues ?? []).map((one) =>
    brokenBy(before, one),
  );
  const added = error.issues.filter((one) => {
    const at = there.indexOf(brokenBy(value, one));
    if (at !== -1) there.splice(at, 1);
    return at === -1;
  });
  if (added.length > 0) throw new Unreadable(reasons({ issues: added }));
  return Object.assign({ format: format.number }, value);
}

/** The text of a file that a change goes on from, with an empty line between two fields, and between two inside a field. */
export const writtenAfter = <Of extends object>(format: Format<Of>, before: Of, value: Of): string =>
  apart(checkedAfter(format, before, value));

/** The same for a new file. */
export const writtenApart = <Of extends object>(format: Format<Of>, value: Of): string => apart(checked(format, value));

/** Without an empty line between two fields, Git can't merge a change of one with a change of the next. */
const apart = (value: object): string => `${fieldsApart(value, (one) => fieldsApart(one, plainly))}\n`;

const plainly = (value: unknown) => JSON.stringify(value, undefined, 2);

function fieldsApart(value: unknown, inside: (one: unknown) => string): string {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return plainly(value);
  const fields = Object.entries(value).map(([key, one]) =>
    `${JSON.stringify(key)}: ${inside(one)}`.replaceAll(/\n(?!\n)/gu, '\n  '),
  );
  return fields.length === 0 ? '{}' : `{\n  ${fields.join(',\n\n  ')}\n}`;
}
