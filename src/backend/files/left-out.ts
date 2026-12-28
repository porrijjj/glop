/** What a new event lacks of the one it goes on from, because it was wrong there. */
import { addressOf, isAddress } from '#backend/rules/files.ts';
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

/** What nobody could keep of what was said about these files before, which somebody attaches again. */
export function leftOutOf(saved: SavedStaged, step: string, files: ReadonlySet<string>): LeftOut[] {
  const last = new Map<string, string>();
  for (const event of saved.events)
    if (event.what === 'attached' && event.step === step)
      for (const file of [...(event.files ?? []), ...(event.supporting ?? [])]) last.set(addressOf(file), event.id);
  return Array.from(files).flatMap((file) => leftOutIn(saved, [last.get(file) ?? ''], (one) => one === file));
}

/** What a fork lacks of its origin: what is wrong in the events it gets, and in what its files were made from. */
export const leftOutOfFork = (saved: SavedStaged, { told, behind }: Inherited): LeftOut[] => [
  ...leftOutIn(saved, told),
  ...behind.flatMap(({ event, file }) => leftOutIn(saved, [event], (one) => one === file.path)),
];
