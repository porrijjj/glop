import { join } from 'node:path';
import type { AssetEvent } from '#backend/files/events.ts';
import { change } from '#backend/files/save.ts';
import { currentAsset } from '#backend/files/current.ts';
import { History } from '#backend/files/history.ts';
import { onDisk, outline } from '#backend/files/look.ts';
import { readAsset } from '#backend/files/read.ts';
import { contentOf } from './content.ts';
import type { Random } from './random.ts';
import { AREA } from './sample-area.ts';

/** A file as somebody hands it in. */
export const fileIn = (folder: string, path: string) => ({ path, sha256: contentOf(join(folder, path)).sha256 });

function savedIn(root: string, id: string) {
  const files = onDisk(root);
  const found = outline(files).assets.get(id);
  const saved = found && readAsset(files, found).value;
  if (!saved) throw new Error(`${id} can't be read`);
  return saved;
}

/** What the next event of this kind takes the place of. */
export function following(root: string, id: string, what: 'handed in' | 'live', step: string) {
  const follows = new History(savedIn(root, id).events).last(what, step);
  return follows.length > 0 ? { follows } : {};
}

/** What a result or a review of the last hand-in of an asset has to name, and the results there are of it. */
function lastHandIn(root: string, id: string) {
  const saved = savedIn(root, id);
  const last = saved.events.findLast((event) => event.what === 'handed in');
  if (!last) throw new Error(`${id} has nothing handed in`);
  const revision = currentAsset(AREA, saved).revisions.get(last.step);
  if (revision === undefined) throw new Error(`${last.step} is not in the plan`);
  const results = saved.events.flatMap((one) => (one.what === 'validated' && one.hand_in === last.id ? [one.id] : []));
  return { judged: { step: last.step, hand_in: last.id, revision }, results };
}

/** Says something about what was handed in last. Not every reviewer saw all results. */
export function judge(
  root: string,
  { id, place }: { readonly id: string; readonly place: string },
  random: Random,
): void {
  const { judged, results } = lastHandIn(root, id);
  const happened = (event: AssetEvent) => change(root, (all) => all.happened('assets', place, event));
  const who = { name: 'Cy' }; // nobody reviews their own work
  const validate = () => {
    const outcome = random.one(['pass', 'fail', 'open'] as const);
    const result = happened({ what: 'validated', who, ...judged, validation: 'taste', outcome, finding: 'Tried.' });
    if (random.below(4) > 0) results.push(result);
  };
  const review = () => {
    const verdict = random.one(['approved', 'approved', 'needs changes'] as const);
    happened({ what: 'reviewed', who, ...judged, verdict, finding: 'Seen.', type: 'person', results });
  };
  for (const act of random.one([[], [validate], [validate, review], [validate, review], [review, validate]])) act();
}
