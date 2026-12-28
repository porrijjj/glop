/** What a new event lacks of the one it goes on from, because it was wrong there. */
import { addressOf, handedIn, isAddress } from '#backend/rules/files.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { Step } from '#backend/rules/shapes.ts';
import type { CurrentStaged } from './current.ts';
import type { Inherited } from './fork.ts';
import type { SavedStaged } from './read.ts';
import type { LeftOut } from './without-wrong.ts';

/** With each file as it is called in the project, for a record with its files in this folder. */
export const namedIn = (folder: string | undefined, leftOut: readonly LeftOut[]): LeftOut[] =>
  leftOut.map(({ file, why }) => {
    if (file === undefined) return { why };
    return { file: folder === undefined || folder === '' || isAddress(file) ? file : `${folder}/${file}`, why };
  });

/**
 * The wrong values in these events, each once, about files that `isTaken` picks. One that is about none can be a link without an address.
 * `undefined` stands for what the record itself says.
 */
function leftOutIn(
  { folder, leftOut = [] }: Pick<SavedStaged, 'folder' | 'leftOut'>,
  events: Iterable<string | undefined>,
  isTaken: (file: string | undefined) => boolean = () => true,
): LeftOut[] {
  const from = new Set(events);
  const own = leftOut.filter(({ event, file }) => from.has(event) && isTaken(file));
  return namedIn(folder, [...new Map(own.map((one) => [JSON.stringify([one.file, one.why]), one])).values()]);
}

/** The step somebody goes on with. */
interface GoingOn extends Pick<CurrentStaged, 'history'> {
  readonly saved: SavedStaged;
  readonly step: Step;
}

/** What nobody could keep of what was said about these files before. `named` has the name each had then, by the one it has now. */
export function leftOutOf({ saved, step, history }: GoingOn, named: ReadonlyMap<string, readonly string[]>): LeftOut[] {
  const key = keyOf(step);
  const names = new Set(Array.from(named.values()).flat());
  const handIns = history.last('handed in', key);
  const last = saved.events.findLastIndex(({ id }) => handIns.includes(id));
  const since = new Set(saved.events.slice(last + 1).map(({ id }) => id));
  const lives = history.last('live', key);
  const known = new Set(handedIn(step).map(addressOf));
  // What was handed in counts before what is live, and took over all that was named live until then
  return [
    ...leftOutIn(saved, handIns, (file) => file === undefined || names.has(file)),
    ...leftOutIn(saved, lives, (file) => file !== undefined && names.has(file) && !known.has(file)),
    ...leftOutIn(saved, since.intersection(new Set(lives)), (file) => file === undefined),
  ];
}

/** What a fork lacks of its origin: what is wrong in the events it gets, and in what its files were made from. */
export const leftOutOfFork = (saved: SavedStaged, { told, behind }: Inherited): LeftOut[] => [
  ...leftOutIn(saved, told),
  ...behind.flatMap(({ event, file }) => leftOutIn(saved, [event], (one) => one === file.path)),
];
