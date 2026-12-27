/** What a file says without the values that are wrong by themselves, such as an address that is none. */
import type { z } from 'zod';
import { ALONE } from '#calls/shapes/address.ts';

type Issue = z.core.$ZodIssue;
type Path = readonly PropertyKey[];

/** Whether only this one value is wrong, and not how others go with it. */
const isAlone = (issue: Issue) => issue.code === 'custom' && issue.params?.[ALONE] === true;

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
 * address. The value has the form of the file otherwise. None when the file has to have it.
 */
export function withoutWrong(says: z.ZodType, value: unknown): unknown {
  const issuesOf = (one: unknown) => says.safeParse(one).error?.issues ?? [];
  const wrong = issuesOf(value).find(isAlone);
  if (!wrong) return value;
  for (let length = wrong.path.length; length > 0; length -= 1)
    for (const instead of [undefined, null]) {
      const left = put(value, wrong.path.slice(0, length), instead);
      if (issuesOf(left).every(({ code }) => code === 'custom')) return withoutWrong(says, left);
    }
  return undefined;
}
