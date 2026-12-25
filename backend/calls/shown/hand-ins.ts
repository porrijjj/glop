/** What was handed in for a step before the files it has now, for whoever compares them. */
import type { Now } from '#backend/cache/now.ts';
import { earlierHandIns } from '#backend/files/current.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { handIn as shape } from '#calls/shapes/asset.ts';
import { Files } from './files.ts';
import type { Mentioned } from './names.ts';
import type { AssetHere } from './saved.ts';
import { whoIn } from './who.ts';

type HandIn = Given<typeof shape>;

/** The newest first. `isFresh` leaves out what the maker said about them. */
export function handInsOf(now: Now, { saved, here }: AssetHere, step: string, mentioned: Mentioned, isFresh: boolean) {
  const files = new Files(now, saved.folder, []);
  const shown = (all: readonly ListedFile[] = []) =>
    all.map((file) => {
      const { path, state } = files.show(file, { isProof: true });
      return Object.assign({ path }, state && { state });
    });
  return earlierHandIns(here.area, saved, step).map(({ handIn, revision }): HandIn => {
    const { id, at, who, note, files: main, attachments } = handIn;
    const own = { id, at: at.toISOString(), who: whoIn(now, who, mentioned) };
    return Object.assign(
      own,
      { files: shown(main), attachments: shown(attachments) },
      revision !== undefined && { revision },
      note !== undefined && !isFresh && { note },
    );
  });
}
