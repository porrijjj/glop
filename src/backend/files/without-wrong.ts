/** What a file says without the values that are wrong by themselves, such as an address that is none. */
import type { z } from 'zod';
import { ALONE } from '#calls/shapes/address.ts';

type Issue = z.core.$ZodIssue;
type Path = readonly PropertyKey[];

/** A wrong value that nobody uses. */
export interface LeftOut {
  /** The file it was said about, as whoever listed that called it. */
  readonly file?: string;
  readonly why: string;
}

/** Whether only this one value is wrong, and not how others go with it. */
export const isAlone = (issue: Issue): boolean => issue.code === 'custom' && issue.params?.[ALONE] === true;

const inside = (whole: unknown, key: PropertyKey): unknown =>
  typeof whole === 'object' && whole !== null
    ? new Map<PropertyKey, unknown>(Object.entries(whole)).get(String(key))
    : undefined;

/** What is at a place. */
export const valueAt = (whole: unknown, path: Path): unknown => path.reduce(inside, whole);

/** The listed file that a place is in. One whose own address is wrong can't be called anything. */
function fileAround(whole: unknown, path: Path): string | undefined {
  for (let length = 1; length < path.length; length += 1) {
    const listed = valueAt(whole, path.slice(0, length));
    const own = ['path', 'link'].find((key) => typeof inside(listed, key) === 'string');
    if (own !== undefined)
      return length === path.length - 1 && path.at(-1) === own ? undefined : String(inside(listed, own));
  }
  return undefined;
}

/** The same with something else at that place, or with nothing there. */
function put(whole: unknown, [key, ...rest]: Path, to: unknown): unknown {
  if (key === undefined) return to;
  if (Array.isArray(whole)) {
    const now = put(whole[Number(key)], rest, to);
    return now === undefined ? whole.toSpliced(Number(key), 1) : whole.with(Number(key), now);
  }
  if (typeof whole !== 'object' || whole === null) return whole;
  const fields = new Map<PropertyKey, unknown>(Object.entries(whole));
  const now = put(fields.get(key), rest, to);
  if (now === undefined) fields.delete(key);
  else fields.set(key, now);
  return Object.fromEntries(fields);
}

/**
 * Takes out each wrong value, or the smallest thing around it that can't be there without one, such as a link without its
 * address. The value has the form of the file otherwise. None when the file has to have it. `leftOut` names all of them.
 */
export function withoutWrong(
  says: z.ZodType,
  value: unknown,
  before: readonly LeftOut[] = [],
): { readonly value: unknown; readonly leftOut: readonly LeftOut[] } {
  const issuesOf = (one: unknown) => says.safeParse(one).error?.issues ?? [];
  const wrong = issuesOf(value).find(isAlone);
  if (!wrong) return { value, leftOut: before };
  const file = fileAround(value, wrong.path);
  const leftOut = [...before, { ...(file !== undefined && { file }), why: wrong.message }];
  for (let length = wrong.path.length; length > 0; length -= 1)
    for (const instead of [undefined, null]) {
      const left = put(value, wrong.path.slice(0, length), instead);
      if (issuesOf(left).every(({ code }) => code === 'custom')) return withoutWrong(says, left, leftOut);
    }
  return { value: undefined, leftOut };
}
