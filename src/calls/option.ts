/** What people type as an option: for a field of a call, and for a property. */
import type { AnyCall } from './call.ts';
import { calls } from './list.ts';

const last = (id: string) => id.slice(id.lastIndexOf('/') + 1);

/** How a field of a call is typed, such as `user-type` for `userType`. */
export const typed = (field: string): string => field.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/** The options of every command that takes properties too. One that can be typed several times is as good without its last letter. */
const TAKEN = new Set([
  'json',
  ...Object.values<AnyCall>(calls)
    .filter(({ others }) => others !== undefined)
    .flatMap(({ takes, fromTerminal = takes }) => Object.keys(fromTerminal.shape).map(typed))
    .flatMap((option) => [option, option.replace(/s$/u, '')]),
]);

/**
 * What people type for a property after the two dashes, such as `wood` for `cakes/wood`. They only have to say which
 * extension brings it while another property is called the same, or a command has an option of that name.
 */
export const optionFor = (id: string, all: readonly { readonly id: string }[]): string =>
  TAKEN.has(last(id)) || all.filter((one) => last(one.id) === last(id)).length > 1 ? id : last(id);
