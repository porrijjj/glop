/** What was handed in for a step before the files it has now, for whoever compares them. */
import type { Now } from '#backend/cache/now.ts';
import { type EarlierHandIn, earlierHandIns } from '#backend/files/current.ts';
import type { Given } from '#calls/call.ts';
import type { handIn as shape } from '#calls/shapes/asset.ts';
import { Files } from './files.ts';
import type { Mentioned } from './names.ts';
import type { AssetHere } from './saved.ts';
import { whoIn } from './who.ts';

type HandIn = Given<typeof shape>;
type Listed = EarlierHandIn['handIn']['files'];

/** The newest first. `isFresh` leaves out what the maker said about them. */
export function handInsOf(now: Now, own: AssetHere, step: string, mentioned: Mentioned, isFresh: boolean) {
  const { saved, here } = own;
  const files = new Files(now, saved.folder, [], { past: () => own });
  const shown = (all: Listed = []) =>
    all.map((file) => {
      if ('link' in file) return { path: file.link };
      const state = files.since(file.path, file.sha256);
      return Object.assign({ path: files.placeOf(file.path) }, state && { state });
    });
  return earlierHandIns(here.area, saved, step).map(({ handIn, revision }): HandIn => {
    const { id, at, who, note, files: main, attachments } = handIn;
    const made = { id, at: at.toISOString(), who: whoIn(now, who, mentioned) };
    return Object.assign(
      made,
      { files: shown(main), attachments: shown(attachments) },
      revision !== undefined && { revision },
      note !== undefined && !isFresh && { note },
    );
  });
}
