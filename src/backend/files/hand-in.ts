/** What somebody made for a step of a record, the way it is saved. */
import { isDeepStrictEqual } from 'node:util';
import { addressOf, asFile, handedIn, isAddress, withoutLinks } from '#backend/rules/files.ts';
import type { ListedFile, Step } from '#backend/rules/shapes.ts';
import type { StagedEvent } from './events.ts';
import { listedWithStaged, pathIn } from './staged-files.ts';
import type { Change } from './change.ts';
import type { SavedStaged } from './read.ts';
import { renamedIn } from './renamed.ts';
import { NotSaved } from './write.ts';

type Live = Extract<StagedEvent, { what: 'live' }>['files'];
type HandIn = Extract<StagedEvent, { what: 'handed in' }>;
/** What it says about the files. */
export type Made = Pick<HandIn, 'files' | 'attachments' | 'note'>;

interface Given {
  readonly files: readonly string[];
  readonly attachments?: readonly string[] | undefined;
  readonly note?: string | undefined;
}

/** What was said about each file of a step before, such as where it came from, which stays with it. */
const knownIn = (before: Step) =>
  new Map([...(before.live ?? []).map(asFile), ...handedIn(before)].map((file) => [addressOf(file), file]));

/** The same for files that were handed in with another name, by the one they have now. It is found like for their results. */
function knownElsewhere(before: Step, now: readonly ListedFile[]) {
  const all = new Map(withoutLinks(handedIn(before)).map((file) => [file.path, file]));
  const alone = Array.from(all.values(), ({ path, sha256 }) => ({ path, sha256 }));
  return new Map(Array.from(renamedIn(alone, now), ([name, next]) => [next, all.get(name)]));
}

/** The files at these places, and the links, while somebody still changes them, so nobody says how they are. */
export function liveOf(saved: SavedStaged, before: Step, places: readonly string[], root: string): Live {
  const known = knownIn(before);
  const all = new Set(places.map((place) => (isAddress(place) ? place : pathIn(saved, place, root))));
  return Array.from(all, (called) => {
    const { name, note, sources, tools, properties } = known.get(called) ?? {};
    const said = Object.entries({ name, note, sources, tools, properties }).filter(([, one]) => one !== undefined);
    return Object.assign(isAddress(called) ? { link: called } : { path: called }, Object.fromEntries(said));
  });
}

/** The files at these places, as they are now, and the names under which something was said about each before. */
export function madeOf(
  saved: SavedStaged,
  before: Step,
  { files, attachments = [], note }: Given,
  all: Change,
): { made: Made; named: Map<string, string[]> } {
  const known = knownIn(before);
  const listed = (places: readonly string[]) =>
    new Map(
      [...new Set(places)].map((place) => listedWithStaged(saved, place, all)).map((one) => [addressOf(one), one]),
    );
  const [own, others] = [listed(files), listed(attachments)];
  const elsewhere = knownElsewhere(before, [...own.values(), ...others.values()]);
  const rows = (some: typeof own) =>
    Array.from(some, ([called, one]) => ({ ...elsewhere.get(called), ...known.get(called), ...one }));
  const link = attachments.find(isAddress);
  if (link !== undefined)
    throw new NotSaved(`${link} is a web link and cannot be an attachment. Hand it in as a main file or remove it`);
  const more = withoutLinks(rows(others));
  const named = [...own.keys(), ...others.keys()].map((called): [string, string[]] => {
    const former = elsewhere.get(called)?.path;
    return [called, former === undefined ? [called] : [called, former]];
  });
  const made = { files: rows(own), ...(more.length > 0 && { attachments: more }), ...(note !== undefined && { note }) };
  return { made, named: new Map(named) };
}

/** Whether somebody named exactly these before. */
export const isSameLive = (files: Live, before: Step): boolean =>
  isDeepStrictEqual(files, (before.live ?? []).map(asFile));

/** Whether a step has exactly this already. A note that nobody gives is no other note. */
export const isSameMade = ({ files, attachments, note }: Made, before: Step): boolean =>
  isDeepStrictEqual([files, attachments], [before.files, before.attachments]) &&
  (note === undefined || note === before.note);
