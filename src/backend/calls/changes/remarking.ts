import { mismatchesSince, standingOf } from '#backend/cache/mismatches.ts';
import type { Changes } from '#backend/calls/does.ts';
import { idIn } from '#backend/files/ids.ts';
import { recordOf } from '#backend/files/places.ts';
import type { InProject } from '#calls/call.ts';

/** Makes a change, and says for which records it is why their work no longer fits them. */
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
    return (after) => {
      const given = answer(after);
      const mismatches = mismatchesSince(after.db, after.setup, before);
      return mismatches.length === 0 ? given : Object.assign({}, given, { mismatches });
    };
  };
