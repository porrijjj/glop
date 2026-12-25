/** What can be wrong with an asset whose steps can be planned. */
import { asFile, evidenceOf, handedIn } from './files.ts';
import { forkProblems } from './fork.ts';
import { infoProblems, pathsOf, type Place } from './info.ts';
import { dataProblems } from './own-data.ts';
import { keyOf, type Plan } from './plan.ts';
import { reportProblems } from './report.ts';
import { reachOf, withoutOldReports } from './revision.ts';
import type { Asset, AssetType, Step } from './shapes.ts';
import type { User } from './team.ts';

/** What an extension adds to an asset has to be what it says. */
const ownDataProblems = (type: AssetType, asset: Asset): string[] => [
  ...dataProblems(type, 'asset', asset, 'asset'),
  ...asset.steps.flatMap((step) => {
    const key = keyOf(step);
    const { results = [], review } = step.report ?? {};
    return [
      ...dataProblems(type, 'step', step, key),
      ...results.flatMap((result) => dataProblems(type, 'result', result, `${key}.${result.validation}`)),
      ...(review ? dataProblems(type, 'review', review, `${key}.review`) : []),
    ];
  }),
];

/** Every file an asset lists, those together that somebody listed together. What was handed in comes first, so a mistake is said where it was made. */
function listsOf({ steps }: Asset): Place[][] {
  const from = (files: (step: Step) => readonly Parameters<typeof asFile>[0][]) =>
    steps.map((step) => files(step).map((file) => ({ place: keyOf(step), file: asFile(file) })));
  return [...from(handedIn), ...from(({ live = [] }) => live), ...from(evidenceOf)];
}

/** A file can come from one that something else has taken the place of since. So only files listed together can go in a loop. */
function filesProblems(type: AssetType, asset: Asset, earlier: ReadonlySet<string>): string[] {
  const lists = listsOf(asset);
  const known = pathsOf(lists.flat()).union(earlier);
  const owner = { kind: 'asset', definedBy: type.extension.name, properties: type.file_properties } as const;
  return [...new Set(lists.flatMap((list) => infoProblems(list, owner, known)))];
}

/** An asset whose steps can be planned. */
export interface Planned {
  readonly asset: Asset;
  readonly plan: Plan;
  readonly revisions: ReadonlyMap<string, string>;
}

/** `earlier` are the files it ever had. */
export function assetProblems(
  type: AssetType,
  { asset, plan, revisions }: Planned,
  team: readonly User[],
  earlier: ReadonlySet<string>,
): string[] {
  const now = withoutOldReports(asset, revisions);
  const reach = reachOf(plan);
  return [
    ...ownDataProblems(type, now),
    ...filesProblems(type, now, earlier),
    ...now.steps.flatMap((step) => reportProblems(type, step, reach.get(keyOf(step)) ?? new Set(), team)),
    ...forkProblems(type, asset, plan.steps),
  ];
}
