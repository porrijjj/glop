/** What people type as an option: for a field of a call, and for a property. */
import { z } from 'zod';
import type { AnyCall } from './call.ts';
import { calls } from './list.ts';

const last = (id: string) => id.slice(id.lastIndexOf('/') + 1);

/** How a field of a call is typed, such as `user-type` for `userType`. */
export const typed = (field: string): string => field.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/** Whether somebody can type it several times, each for one of its values. */
function isMany(field: unknown): boolean {
  if (field instanceof z.ZodOptional || field instanceof z.ZodNullable) return isMany(field.unwrap());
  return field instanceof z.ZodArray || (field instanceof z.ZodUnion && field.options.some(isMany));
}

/** Nobody types these for a call: every command takes the project, and `me` is whoever they work as. */
export const KNOWN: readonly string[] = ['project', 'me'];

/** What somebody can type for a call. One that can be typed several times is as good without its last letter. */
const typedFor = ({ takes, fromTerminal = takes, onlyPage = [] }: AnyCall): string[] =>
  Object.entries(fromTerminal.shape)
    .filter(([field]) => ![...KNOWN, ...onlyPage].includes(field))
    .flatMap(([field, its]) => (isMany(its) ? [typed(field), typed(field).replace(/s$/u, '')] : typed(field)));

/** The options of every command that takes properties too. `help` is no field of a call, and wins wherever somebody types it. */
export const OPTIONS: ReadonlySet<string> = new Set([
  'project',
  'json',
  'help',
  ...Object.values<AnyCall>(calls)
    .filter(({ others }) => others !== undefined)
    .flatMap(typedFor),
]);

/**
 * What people type for a property after the two dashes, such as `wood` for `cakes/wood`. They only have to say which
 * extension brings it while another property is called the same, or a command has an option of that name.
 */
export const optionFor = (id: string, all: readonly { readonly id: string }[]): string =>
  OPTIONS.has(last(id)) || all.filter((one) => last(one.id) === last(id)).length > 1 ? id : last(id);
