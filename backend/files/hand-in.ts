/** What somebody made for a step of an asset, the way it is saved. */
import { isDeepStrictEqual } from 'node:util';
import { addressOf, asFile, handedIn, isAddress, withoutLinks } from '#backend/rules/files.ts';
import type { Step } from '#backend/rules/shapes.ts';
import type { AssetEvent } from './events.ts';
import { listedWithAsset, pathIn } from './asset-files.ts';
import type { Change } from './change.ts';
import type { SavedAsset } from './read.ts';
import { NotSaved } from './write.ts';

type Live = Extract<AssetEvent, { what: 'live' }>['files'];
type HandIn = Extract<AssetEvent, { what: 'handed in' }>;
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

/** The files at these places while somebody still changes them, so nobody says how they are. */
export function liveOf(saved: SavedAsset, before: Step, places: readonly string[], root: string): Live {
  const known = knownIn(before);
  const link = places.find(isAddress);
  if (link !== undefined) throw new NotSaved(`${link} is a web link, not a live file, so leave it out`);
  return [...new Set(places.map((place) => pathIn(saved, place, root)))].map((path) => {
    const { name, note, sources, tools, properties } = known.get(path) ?? {};
    const said = Object.entries({ name, note, sources, tools, properties }).filter(([, one]) => one !== undefined);
    return Object.assign({ path }, Object.fromEntries(said));
  });
}

/** The files at these places, as they are now. */
export function madeOf(saved: SavedAsset, before: Step, { files, attachments = [], note }: Given, all: Change): Made {
  const known = knownIn(before);
  const rows = (places: readonly string[]) => {
    const listed = new Map(
      [...new Set(places)].map((place) => listedWithAsset(saved, place, all)).map((one) => [addressOf(one), one]),
    );
    return Array.from(listed, ([called, one]) => ({ ...known.get(called), ...one }));
  };
  const link = attachments.find(isAddress);
  if (link !== undefined)
    throw new NotSaved(`${link} is a web link, not an attachment, so hand it in as a main file or leave it out`);
  const main = rows(files);
  const others = withoutLinks(rows(attachments));
  return { files: main, ...(others.length > 0 && { attachments: others }), ...(note !== undefined && { note }) };
}

/** Whether somebody named exactly these before. */
export const isSameLive = (files: Live, before: Step): boolean =>
  isDeepStrictEqual(files, (before.live ?? []).map(asFile));

/** Whether a step has exactly this already. A note that nobody gives is no other note. */
export const isSameMade = ({ files, attachments, note }: Made, before: Step): boolean =>
  isDeepStrictEqual([files, attachments], [before.files, before.attachments]) &&
  (note === undefined || note === before.note);
