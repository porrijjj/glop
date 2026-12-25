/** The steps of an asset and the order they are done in. */
import { type Graph, leadsBack, turns, walk } from './graph.ts';
import { refuse } from './invalid.ts';
import { asFile } from './files.ts';
import { byCharacter, duplicates, idsOf, joined } from './lists.ts';
import { stagesOf } from './area.ts';
import type { Area, Asset, Stage, Step } from './shapes.ts';

/** What a step is called everywhere: its stage alone for the whole asset, part.stage for a part. */
export const keyOf = ({ part, stage }: Pick<Step, 'part' | 'stage'>): string =>
  part === undefined ? stage : `${part}.${stage}`;

export interface Plan {
  readonly steps: ReadonlyMap<string, Step>;
  /** The steps each one waits for. */
  readonly waits: Graph;
  /** The steps whose approvals matter to each one. It doesn't wait for all of them. */
  readonly before: Graph;
  /** Every step after all that it waits for. */
  readonly order: readonly string[];
}

/**
 * The asset with a step for every stage it still has to go through and has none for: the whole asset, with nothing handed
 * in. Nothing is written to the asset's file. A stage its type calls optional is left out until it has a step.
 */
export function withMissing(area: Area, asset: Asset): Asset {
  const type = area.types.find((one) => one.id === asset.type);
  const missing = (type?.stages ?? []).filter(
    (stage) => !(type?.optional ?? []).includes(stage) && !asset.steps.some((step) => step.stage === stage),
  );
  return { ...asset, steps: [...asset.steps, ...missing.map((stage) => ({ stage }))] };
}

function partProblems({ parts = [] }: Asset): string[] {
  const known = new Set(parts.map((part) => part.id));
  const above = new Map(parts.map(({ id, parent }) => [id, parent === undefined ? [] : [parent]]));
  return [
    ...duplicates(parts, 'part'),
    ...parts.flatMap(({ id, parent }) =>
      parent === undefined || known.has(parent) ? [] : `Part ${id}: unknown parent ${parent}`,
    ),
    ...walk(above)
      .loops.flatMap(turns)
      .map((loop) => `Part ${leadsBack(loop)}`),
  ];
}

const isPlanned = (asset: Asset, stage: string) =>
  asset.steps.some((step) => step.stage === stage && step.part === undefined);

/** Whether the part and the stage of a step are there. */
function placeProblems(key: string, { part, stage }: Step, asset: Asset, stages: readonly Stage[]): string[] {
  const unknown =
    part === undefined || (asset.parts ?? []).some((one) => one.id === part)
      ? []
      : [`Step ${key}: unknown part ${part}`];
  if (!stages.some((one) => one.id === stage))
    return [
      ...unknown,
      `Step ${key}: stage ${stage} is not in type ${asset.type}, so remove it or use ${joined(idsOf(stages))}`,
    ];
  if (!isPlanned(asset, stage))
    return [
      ...unknown,
      `Step ${key}: stage ${stage} is not planned for the whole asset, so add a step for ${stage} on the whole asset first`,
    ];
  return unknown;
}

/** Whether the stage of a step can hold what the step has. */
function contentProblems(key: string, step: Step, asset: Asset, stages: readonly Stage[]): string[] {
  const { stage, files = [], live = [], attachments = [] } = step;
  const own = stages.find((one) => one.id === stage);
  const onlyOne = own?.holds === 'one' && isPlanned(asset, stage);
  const linking = idsOf(stages.filter((one) => one.links === true));
  const elsewhere = (what: string) => (linking.length > 0 ? `, or put the link in ${what}${linking.join(' or ')}` : '');
  const isLink = (file: (typeof live)[number]) => 'link' in asFile(file);
  return [
    ...(onlyOne && files.length > 1
      ? [
          `${key}: stage ${stage} holds only one main file, so keep one file in files and move any supporting files to attachments`,
        ]
      : []),
    ...(onlyOne && live.length > 1
      ? [`${key}: stage ${stage} holds only one live file, so list only one file in live`]
      : []),
    ...(own && own.links !== true && files.some(isLink)
      ? [`${key}: stage ${stage} can't hold links, so hand in a file instead${elsewhere('')}`]
      : []),
    ...(attachments.some(isLink)
      ? [`${key}: attachments can't hold links, so attach a file instead${elsewhere('the files of ')}`]
      : []),
    ...(live.some(isLink)
      ? [`${key}: live can't hold links, so list a file instead${elsewhere('the files of ')}`]
      : []),
    ...(step.attachments && !step.files
      ? [`${key}: attachments require a handed-in file, so hand in files first or remove attachments`]
      : []),
  ];
}

function stepProblems(step: Step, asset: Asset, stages: readonly Stage[], known: ReadonlyMap<string, Step>): string[] {
  const key = keyOf(step);
  const unknown = (step.after ?? []).filter((other) => !known.has(other));
  return [
    ...placeProblems(key, step, asset, stages),
    ...contentProblems(key, step, asset, stages),
    ...unknown.map((other) => `Step ${key}: waits for unknown step ${other}`),
  ];
}

type Steps = ReadonlyMap<string, Step>;

const planned = (steps: Steps, part: string | undefined, stage: string): string[] => {
  const key = keyOf(part === undefined ? { stage } : { part, stage });
  return steps.has(key) ? [key] : [];
};

/** The step each one goes on from: the same section's previous planned stage. If it has none, the previous one of what it is inside. */
function previousOf(steps: Steps, asset: Asset, stages: readonly string[]): ReadonlyMap<string, string> {
  return new Map(
    [...steps].flatMap(([key, { part, stage }]) => {
      const earlier = stages.slice(0, stages.indexOf(stage)).toReversed();
      const [previous] = around(asset, part).flatMap((section) =>
        earlier.flatMap((one) => planned(steps, section, one)),
      );
      return previous === undefined ? [] : [[key, previous] as const];
    }),
  );
}

/** The steps each step waits for, by the rules that need no words in the asset. Each leads to an earlier stage, or to a deeper part in the same stage. */
function waitsOf(steps: Steps, asset: Asset, previous: ReadonlyMap<string, string>): Graph {
  const waits = new Map([...steps].map(([key, step]) => [key, new Set(step.after)]));
  for (const [key, { part, stage }] of steps) {
    const before = previous.get(key);
    if (before !== undefined) waits.get(key)?.add(before);
    // In the same stage, the parts inside something come before it, so the whole asset comes last.
    const [outer] = around(asset, part)
      .slice(1)
      .flatMap((section) => planned(steps, section, stage));
    if (outer !== undefined) waits.get(outer)?.add(key);
  }
  return new Map(Array.from(waits, ([key, others]) => [key, Array.from(others).toSorted(byCharacter)]));
}

/**
 * The steps whose approvals matter to each step: those it waits for, those of the stage it goes on from that are about the
 * same section, what it is inside or what is inside it, and those of its own stage that are about what is inside it.
 */
function beforeOf(steps: Steps, asset: Asset, previous: ReadonlyMap<string, string>, waits: Graph): Graph {
  const all = Array.from(steps, ([key, { part, stage }]) => ({ key, part, stage, sections: around(asset, part) }));
  return new Map(
    all.map(({ key, part, stage, sections }) => {
      const from = steps.get(previous.get(key) ?? '')?.stage;
      const touching = all.filter((other) => {
        const isInside = other.part !== part && other.sections.includes(part);
        return other.stage === stage ? isInside : other.stage === from && (isInside || sections.includes(other.part));
      });
      return [key, [...new Set([...(waits.get(key) ?? []), ...touching.map((other) => other.key)])]];
    }),
  );
}

/** A part and everything it is inside, from the inside out. Undefined is the whole asset. */
function around(asset: Asset, part: string | undefined): (string | undefined)[] {
  if (part === undefined) return [undefined];
  return [part, ...around(asset, asset.parts?.find((one) => one.id === part)?.parent)];
}

/** Refuses an asset whose parts or steps can't be planned like this. */
export function planOf(area: Area, asset: Asset): Plan {
  refuse(partProblems(asset));
  const stages = stagesOf(area, asset.type);
  const steps = new Map(asset.steps.map((step) => [keyOf(step), step]));
  refuse([
    ...(steps.size === asset.steps.length ? [] : ['Duplicate step in asset plan']),
    ...[...steps.values()].flatMap((step) => stepProblems(step, asset, stages, steps)),
  ]);
  const previous = previousOf(steps, asset, idsOf(stages));
  const waits = waitsOf(steps, asset, previous);
  const { order, loops } = walk(waits);
  // In the order they would be done, so the first one comes again at the end
  const [loop] = loops.map((names) => [...names, ...names.slice(0, 1)].toReversed());
  refuse(loop ? [`Circular step dependency: ${loop.join(' -> ')}`] : []);
  return { steps, waits, before: beforeOf(steps, asset, previous, waits), order };
}
