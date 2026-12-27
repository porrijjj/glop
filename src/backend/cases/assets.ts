/** What the rules say about an asset and what comes with it. */
import { assetTypesOf } from '#backend/rules/asset-type.ts';
import { assetStatus } from '#backend/rules/asset.ts';
import { fileProblems, type Found } from '#backend/rules/disk.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { Asset, Extension } from '#backend/rules/shapes.ts';
import { workflowOf } from '#backend/rules/steps.ts';
import { besideExtension, projectTagProblems, tagsByGroup } from '#backend/rules/tags.ts';
import type { User } from '#backend/rules/team.ts';
import { stepAnswer } from './step.ts';

type Tags = Parameters<typeof besideExtension>[1];

/** Where an asset and each of its steps stand. */
export function asset(one: { extension: Extension; asset: Asset; tags?: Tags; users?: readonly User[] }) {
  const type = assetTypesOf(one.extension).get(one.asset.type);
  if (!type) throw new Error(`No case may have an asset type that isn't there, such as ${one.asset.type}`);
  const steps = workflowOf(type, one.asset, one.users ?? []);
  const own = one.tags && besideExtension(one.extension, one.tags).own;
  const { stages, ...status } = assetStatus(type, one.asset, steps);
  return {
    ...status,
    stages: stages.map((stage) => Object.assign({}, stage, { unchosen: stage.unchosen.map(({ group }) => group.id) })),
    steps: Object.fromEntries(Array.from(steps, ([key, found]) => [key, stepAnswer(type, one.asset, found)])),
    tags: tagsByGroup(one.extension, one.asset, own),
    problems: own && projectTagProblems(own, one.asset),
  };
}

export function tags({ extension, tags: declared }: { extension: Extension; tags: Tags }) {
  const { own, notices } = besideExtension(extension, declared);
  return { tags: idsOf(own.tags), groups: idsOf(own.tag_groups), leftOut: own.leftOut, notices };
}

/** `disk` has what is in each file, or nothing for one that is gone. Every report is about the files as they are. */
export function files({ asset: of, disk }: { asset: Asset; disk: Readonly<Record<string, Found | null>> }) {
  const revisions = of.steps.flatMap((step) => (step.report ? [[keyOf(step), step.report.revision] as const] : []));
  const found = Object.entries(disk).flatMap(([path, file]) => (file ? [[path, file] as const] : []));
  return fileProblems(of, new Map(revisions), new Map(found));
}
