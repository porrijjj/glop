import { mismatchesSince, standingOf } from '#backend/cache/mismatches.ts';
import type { Changes } from '#backend/calls/does.ts';
import { idIn } from '#backend/files/ids.ts';
import { neededSince } from '#backend/files/need-edition.ts';
import { recordOf } from '#backend/files/places.ts';
import type { InProject } from '#calls/call.ts';

/** Makes a change, and says for which records it is why their work no longer fits them, and whether everybody needs a newer Glopper because of it. */
export const remarking =
  <Of extends InProject>(changes: Changes<Of>): Changes<Of> =>
  (now, takes, all) => {
    const answer = changes(now, takes, all);
    // Nothing is saved yet, so this is how it was
    const before = standingOf(
      now.db,
      now.setup,
      all.writes.flatMap(({ place }) => idIn(recordOf(place) ?? '') ?? []),
    );
    const requires = neededSince(all);
    return (after) => {
      const given = answer(after);
      const mismatches = mismatchesSince(after.db, after.setup, before);
      return Object.assign({}, given, mismatches.length > 0 && { mismatches }, requires !== undefined && { requires });
    };
  };
