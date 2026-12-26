/** What a fork takes from the asset it comes from. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import { notDownloaded } from '#backend/files/pointer.ts';
import { evidenceOf, handedIn, withoutLinks } from '#backend/rules/files.ts';
import { licenseCopies } from '#backend/rules/info.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { ListedFile, Step } from '#backend/rules/shapes.ts';
import { type AssetHere, planned, titleOf } from './asset-here.ts';

/** Its steps before a stage, which stay as they are. Each has to be done, with everything it was built on. */
export function fixedBefore(own: AssetHere, stage: string): Step[] {
  const { type, saved, stands, today, problems } = own;
  if (!stands) throw new Refused(`Correct this first in ${saved.text.name}: ${problems.join('\n')}`);
  const stages = idsOf(type.stages);
  const before = new Set(stages.slice(0, stages.indexOf(stage)));
  const steps = planned(own);
  const called = (key: string) => {
    const step = steps.get(key);
    return titleOf(own, step ?? { stage: key });
  };
  if (![...steps.values()].some((step) => step.stage === stage))
    throw new Refused(
      `${saved.text.name} has nothing planned for ${called(stage)}, so there is nothing to do differently`,
    );
  const isFixed = (key: string) => before.has(steps.get(key)?.stage ?? '');
  const fixed = [...steps.keys()].filter(isFixed);
  const wrong = fixed.flatMap((key) => {
    const { workflow = 'to do' } = stands.get(key) ?? {};
    if (workflow !== 'done') return [`${called(key)} is ${workflow}, so finish it before you fork after it`];
    const later = (today?.below.get(key) ?? []).filter((other) => !isFixed(other));
    return later.map((other) => `${called(key)} was built on ${called(other)}, so fork at an earlier stage`);
  });
  if (wrong.length > 0) throw new Refused(wrong.join('\n'));
  return own.asset.steps.filter((step) => isFixed(keyOf(step)));
}

/**
 * Every file these steps list, as it is now, with the copies of licenses that they and `others` need. One that is gone is left
 * out, and one that isn't downloaded can't be copied.
 */
export function filesOf(
  { saved: { folder = '' }, look }: AssetHere,
  steps: readonly Step[],
  others: readonly ListedFile[],
) {
  const files = steps.flatMap((step) => [...handedIn(step), ...evidenceOf(step)]);
  const paths = new Set([
    ...withoutLinks(files).map(({ path }) => path),
    ...[...files, ...others].flatMap(licenseCopies),
  ]);
  return Array.from(paths).flatMap((path) => {
    const place = placeIn(folder, path);
    const found = look(place);
    if (found?.toDownload !== undefined) throw new Refused(notDownloaded(place));
    return found ? [{ path, sha256: found.sha256 }] : [];
  });
}
