/** What can be wrong with an asset whose steps can be planned. */
import { asFile, evidenceOf, handedIn } from './files.ts';
import { forkProblems } from './fork.ts';
import { infoProblems } from './info.ts';
import { idsOf, listed } from './lists.ts';
import { keyOf, type Plan } from './plan.ts';
import { reportProblems } from './report.ts';
import { reachOf } from './revision.ts';
import type { Area, Asset, Step } from './shapes.ts';
import { choicesFor, chosenProblems } from './tags.ts';
import type { User } from './team.ts';

/** Its type and tags have to be ones the area has. */
export function typeProblems(area: Area, { type, tags = [] }: Asset): string[] {
  if (!idsOf(area.types).includes(type))
    return [`Unknown asset type ${type} for ${area.id}, so use ${listed(idsOf(area.types))}`];
  return [
    ...chosenProblems(area.id, area.tags, choicesFor(area, type), tags),
    ...area.tags
      .filter((tag) => tags.includes(tag.id) && !tag.types.includes(type))
      .map((tag) => `Tag ${tag.id} does not support type ${type} (only ${listed(tag.types)}), so remove it`),
  ];
}

/** An area says which data of its own there can be. Whether that has the right form is checked when a file is read. */
function dataProblems(area: Area, asset: Asset): string[] {
  const problem = (kind: keyof NonNullable<Area['data']>, row: { readonly data?: unknown }, place: string) =>
    row.data === undefined || area.data?.[kind] ? [] : [`${place}: area does not allow ${kind} data`];
  return [
    ...problem('asset', asset, 'asset'),
    ...asset.steps.flatMap((step) => {
      const key = keyOf(step);
      return [
        ...problem('step', step, key),
        ...(step.report?.results ?? []).flatMap((result) => problem('result', result, `${key}.${result.validation}`)),
        ...(step.report?.review ? problem('review', step.report.review, `${key}.review`) : []),
      ];
    }),
  ];
}

/** Every file an asset lists. What was handed in comes first, so a mistake is said where it was made. */
function filesOf({ steps }: Asset) {
  const from = (files: (step: Step) => Parameters<typeof asFile>[0][]) =>
    steps.flatMap((step) => files(step).map((file) => ({ place: keyOf(step), file: asFile(file) })));
  return [...from(handedIn), ...from((step) => [...(step.live ?? []), ...evidenceOf(step)])];
}

/** The asset without its reports about earlier files. Those count for nothing, so nothing in them can be wrong. */
const withoutOldReports = (asset: Asset, revisions: ReadonlyMap<string, string>): Asset => ({
  ...asset,
  steps: asset.steps.map((step) => {
    const { report, ...rest } = step;
    return report && report.revision !== revisions.get(keyOf(step)) ? rest : step;
  }),
});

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
    ...dataProblems(area, now),
    ...infoProblems(filesOf(now), { kind: 'asset', definedBy: area.name, properties: area.file_properties ?? [] }),
    ...now.steps.flatMap((step) => reportProblems(area, step, reach.get(keyOf(step)) ?? new Set(), team)),
    ...forkProblems(area, asset, plan.steps),
  ];
}
