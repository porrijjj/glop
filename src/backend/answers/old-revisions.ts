/**
 * The old version had the names of files in a revision, so a renamed file had to be reviewed again. This turns its revisions
 * into those of today. It goes away with the conversion and the old answer sheet.
 */
import { Invalid } from '#backend/rules/invalid.ts';
import { planOf, withMissing } from '#backend/rules/plan.ts';
import { contentOf, revisionsOf } from '#backend/rules/revision.ts';
import type { Asset, AssetType, Step } from '#backend/rules/shapes.ts';

type File = NonNullable<Step['files']>[number];

/** With its name in its fingerprint, a file comes out as it did in the old version. */
const named = <Of extends File>(file: Of): Of =>
  'link' in file ? file : { ...file, sha256: `${file.path} ${file.sha256}` };

const withNamesIn = (step: Step): Step =>
  Object.assign(
    {},
    step,
    step.files && { files: step.files.map(named) },
    step.attachments && { attachments: step.attachments.map(named) },
  );
const withNames = (asset: Asset): Asset => ({ ...asset, steps: asset.steps.map(withNamesIn) });

/** What a step hands in, as a fork remembered it. */
export const oldContentOf = (step: Step): string => contentOf(withNamesIn(step));

/** Of every step, also of those it still has to go through. Nothing that is handed in is about those. */
const revisionsIn = (type: AssetType, asset: Asset): ReadonlyMap<string, string> =>
  new Map([withMissing(type, asset), asset].flatMap((one) => Array.from(revisionsOf(planOf(type, one)))));

export const oldRevisions = (type: AssetType, asset: Asset): ReadonlyMap<string, string> =>
  revisionsIn(type, withNames(asset));

/** The same, which can be the asset itself or what was said about it, with a new revision wherever it has one of the old ones. */
function renewed<Of>(value: Of, type: AssetType, asset: Asset): Of {
  const revisions = revisionsIn(type, asset);
  const now = new Map([
    ...Array.from(oldRevisions(type, asset), ([key, old]) => [old, revisions.get(key) ?? ''] as const),
    ...asset.steps.map((step) => [oldContentOf(step), contentOf(step)] as const),
  ]);
  return JSON.parse(
    JSON.stringify(value, (_, one: unknown) => (typeof one === 'string' ? (now.get(one) ?? one) : one)),
  ) as Of;
}

/** An asset of the sheet with the revisions of today, and its old ones. Steps that make no plan have none. */
export function withOldRevisions(type: AssetType, asset: Asset) {
  try {
    return { asset: renewed(asset, type, asset), revisions: oldRevisions(type, asset) };
  } catch (error) {
    if (error instanceof Invalid) return { asset, revisions: new Map<string, string>() };
    throw error;
  }
}
