/** Lists files of the project with a record. */
import { isDeepStrictEqual } from 'node:util';
import { isAddress } from '#backend/rules/files.ts';
import { ownFile } from './staged-files.ts';
import type { Change } from './change.ts';
import { copiedBeside, copiedTo } from './copied-files.ts';
import { foldersWith } from './copied-folder.ts';
import type { ByHandEvent } from './events.ts';
import { goesThroughStages, type SavedRecord as Saved, withPlace } from './read.ts';
import type { WithOthers } from './single.ts';
import { withProgram } from './with-program.ts';

interface Placed {
  path: string;
  sha256?: string;
}
type Listed =
  | { link: string }
  | { path: string; program: string }
  | (Placed & { name?: string; needed?: readonly Placed[] });

type Said = Omit<Extract<ByHandEvent, { what: 'commented' }>, 'files'>;

/** Each in the place where somebody named it. */
function listedWith(saved: Saved, { files: all = [], singles }: Shows, id: string, change: Change): Listed[] {
  const own = new Map<string, Listed | undefined>(foldersWith(saved, { files: all, singles }, id, change));
  if (goesThroughStages(saved))
    for (const place of all) if (!own.has(place) && !isAddress(place)) own.set(place, ownFile(saved, place, change));
  const others = all.filter((place) => !own.get(place));
  const copies = new Map(copiedTo(saved, others, id, change).map((file, at) => [others[at], file]));
  return all.flatMap((place) => own.get(place) ?? copies.get(place) ?? []);
}

export interface Shows {
  /** Their places. */
  readonly files?: readonly string[] | undefined;
  /** Those of them that bring others. */
  readonly singles?: ReadonlyMap<string, WithOthers> | undefined;
  /** The full paths of those that the page brought, which get a copy side by side. */
  readonly added?: readonly string[] | undefined;
  /** What opens the only one of them. */
  readonly program?: string | undefined;
}

function shownWith(saved: Saved, { added = [], program, ...named }: Shows, id: string, change: Change): Listed[] {
  if (program !== undefined && named.files) return named.files.map((file) => withProgram(change, file, program));
  return [...listedWith(saved, named, id, change), ...copiedBeside(saved, added, id, change)];
}

/** Adds a comment with these files, and returns its ID. */
export function commented(
  saved: Saved,
  { files: places, singles, added, program, id: own, ...said }: Said & Shows & { readonly id?: string },
  all: Change,
): string {
  const id = own ?? all.newId();
  const files = (places ?? added) && shownWith(saved, { files: places, singles, added, program }, id, all);
  return all.happened(saved.place, { ...said, ...(files && { files }) }, id);
}

/** Whether a comment that is saved shows exactly these files, as they are now, and asks the same. */
export function showsSame(
  saved: Saved,
  { id, files = [], question }: Pick<Said, 'question'> & { readonly id: string; readonly files?: readonly unknown[] },
  { question: asked, ...shows }: Shows & { readonly question?: Said['question'] | undefined },
  all: Change,
): boolean {
  const listed = shownWith(saved, shows, id, all).map((file) =>
    goesThroughStages(saved) ? withPlace(file, saved.place) : file,
  );
  return isDeepStrictEqual([files, question], [listed, asked]);
}
