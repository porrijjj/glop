/** What can be wrong with an asset whose steps can be planned. */
import { asFile, evidenceOf, handedIn } from './files.ts';
import { forkProblems } from './fork.ts';
import { infoProblems } from './info.ts';
import { dataProblems } from './own-data.ts';
import { keyOf, type Plan } from './plan.ts';
import { reportProblems } from './report.ts';
import { reachOf, withoutOldReports } from './revision.ts';
import type { Area, Asset, Step } from './shapes.ts';
import type { User } from './team.ts';

/** What an area adds to an asset has to be what the area says. */
const ownDataProblems = (area: Area, asset: Asset): string[] => [
  ...dataProblems(area, 'asset', asset, 'asset'),
  ...asset.steps.flatMap((step) => {
    const key = keyOf(step);
    const { results = [], review } = step.report ?? {};
    return [
      ...dataProblems(area, 'step', step, key),
      ...results.flatMap((result) => dataProblems(area, 'result', result, `${key}.${result.validation}`)),
      ...(review ? dataProblems(area, 'review', review, `${key}.review`) : []),
    ];
  }),
];

/** Every file an asset lists. What was handed in comes first, so a mistake is said where it was made. */
function filesOf({ steps }: Asset) {
  const from = (files: (step: Step) => Parameters<typeof asFile>[0][]) =>
    steps.flatMap((step) => files(step).map((file) => ({ place: keyOf(step), file: asFile(file) })));
  return [...from(handedIn), ...from((step) => [...(step.live ?? []), ...evidenceOf(step)])];
}

export function assetProblems(
  area: Area,
  asset: Asset,
  plan: Plan,
  revisions: ReadonlyMap<string, string>,
  team: readonly User[],
): string[] {
  const now = withoutOldReports(asset, revisions);
  const reach = reachOf(plan);
  return [
    ...ownDataProblems(area, now),
    ...infoProblems(filesOf(now), { kind: 'asset', definedBy: area.name, properties: area.file_properties ?? [] }),
    ...now.steps.flatMap((step) => reportProblems(area, step, reach.get(keyOf(step)) ?? new Set(), team)),
    ...forkProblems(area, asset, plan.steps),
  ];
}
