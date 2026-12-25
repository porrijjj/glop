/** What somebody made for a step of an asset, the way it is saved. */
import { isDeepStrictEqual } from 'node:util';
import { addressOf, asFile, handedIn, isAddress, withoutLinks } from '#backend/rules/files.ts';
import type { Step } from '#backend/rules/shapes.ts';
import type { AssetEvent } from './events.ts';
import { listedWithAsset } from './asset-files.ts';
import type { SavedAsset } from './read.ts';
import { NotSaved } from './write.ts';

type HandIn = Extract<AssetEvent, { what: 'handed in' }>;
/** What it says about the files. */
export type Made = Pick<HandIn, 'files' | 'attachments' | 'note'>;

interface Given {
  readonly files: readonly string[];
  readonly attachments?: readonly string[] | undefined;
  readonly note?: string | undefined;
}

/** The files at these places. What was said about one before, such as where it came from, stays with it. */
export function madeOf(saved: SavedAsset, before: Step, { files, attachments = [], note }: Given, root: string): Made {
  const known = new Map(
    [...(before.live ?? []).map(asFile), ...handedIn(before)].map((file) => [addressOf(file), file]),
  );
  const rows = (places: readonly string[]) => {
    const all = new Map(
      [...new Set(places)].map((place) => listedWithAsset(saved, place, root)).map((one) => [addressOf(one), one]),
    );
    return Array.from(all, ([called, one]) => ({ ...known.get(called), ...one }));
  };
  const link = attachments.find(isAddress);
  if (link !== undefined) throw new NotSaved(`${link} is no file, so hand it in with the others or leave it out`);
  const main = rows(files);
  const others = withoutLinks(rows(attachments));
  return { files: main, ...(others.length > 0 && { attachments: others }), ...(note !== undefined && { note }) };
}

/** Whether a step has exactly this already. A note that nobody gives is no other note. */
export const isSameMade = ({ files, attachments, note }: Made, before: Step): boolean =>
  isDeepStrictEqual([files, attachments], [before.files, before.attachments]) &&
  (note === undefined || note === before.note);
