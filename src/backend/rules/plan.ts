/** The steps of a record and the order they are done in. */
import { type Graph, leadsBack, together, turns, walk } from './graph.ts';
import { refuse } from './invalid.ts';
import { byCharacter, duplicates, idsOf } from './lists.ts';
import { firstOf, neededIn } from './staged-type.ts';
import type { Sentence } from './sentence.ts';
import type { ListedFile, StagedWork, StagedType, Stage, Step } from './shapes.ts';

/** What a step is called everywhere: its stage alone for the whole record, part.stage for a part. */
export const keyOf = ({ part, stage }: Pick<Step, 'part' | 'stage'>): string =>
  part === undefined ? stage : `${part}.${stage}`;

export interface Plan {
  readonly steps: ReadonlyMap<string, Step>;
  /** The steps each one waits for. */
  readonly waits: Graph;
  /** Every step that each one is built on, also through others. Those of the parts beside its own are left out. */
  readonly below: Graph;
  /** Those of them that it is only built on because its extension has parts wait for the whole, also through others. */
  readonly byExtension: Graph;
  /** The step each one goes on from: the same section's previous planned stage. If it has none, the previous one of what it is inside. */
  readonly previous: ReadonlyMap<string, string>;
  /** Every step after all that it waits for. */
  readonly order: readonly string[];
}

/**
 * The record with a step for every stage it still has to go through and has none for: the whole record, with nothing handed
 * in. Nothing is written to the record's file. A stage its type calls optional is left out until it has a step.
 */
export function withMissing(type: StagedType, work: StagedWork): StagedWork {
  const needed = work.steps.length === 0 ? firstOf(type) : neededIn(type); // one without any stands nowhere
  const missing = idsOf(needed).filter((stage) => !work.steps.some((step) => step.stage === stage));
  return { ...work, steps: [...work.steps, ...missing.map((stage) => ({ stage }))] };
}

function partProblems({ parts = [] }: StagedWork): string[] {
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

const isPlanned = (work: StagedWork, stage: string) =>
  work.steps.some((step) => step.stage === stage && step.part === undefined);

/** Whether the part and the stage of a step are there. */
function placeProblems(key: string, { part, stage }: Step, work: StagedWork, { own, stages }: StagedType): string[] {
  const unknown =
    part === undefined || (work.parts ?? []).some((one) => one.id === part)
      ? []
      : [`Step ${key}: unknown part ${part}`];
  // Every step began in a stage that was there, so when it isn't, the extension changed
  if (!stages.some((one) => one.id === stage))
    return [
      ...unknown,
      `Step ${key}: stage ${stage} is not in type ${own}. Install a version of its extension that includes it`,
    ];
  if (!isPlanned(work, stage))
    return [
      ...unknown,
      `Step ${key}: stage ${stage} is not planned for the whole record, so add a step for ${stage} on the whole record first`,
    ];
  return unknown;
}

const isLink = (file: ListedFile) => 'link' in file;

function stepContentProblems(step: Step, work: StagedWork, stages: readonly Stage[]): string[] {
  const key = keyOf(step);
  const { stage, files = [], supporting = [] } = step;
  const own = stages.find((one) => one.id === stage);
  const onlyOne = own?.holds === 'one' && isPlanned(work, stage);
  const linking = idsOf(stages.filter((one) => one.links === true));
  const elsewhere = (what: string) => (linking.length > 0 ? `, or put the link in ${what}${linking.join(' or ')}` : '');
  return [
    ...(onlyOne && files.length > 1
      ? [`${key}: stage ${stage} holds only one main file, so detach the others or attach them as supporting files`]
      : []),
    ...(own && own.links !== true && files.some(isLink)
      ? [`${key}: stage ${stage} can't hold links, so use a file instead${elsewhere('')}`]
      : []),
    ...(supporting.some(isLink)
      ? [`${key}: a supporting file can't be a link, so attach a file instead${elsewhere('the files of ')}`]
      : []),
  ];
}

/** What the stages of its steps can't hold. That changes with every file, and no plan depends on it. */
export function contentProblems({ stages }: StagedType, work: StagedWork): string[] {
  return work.steps.flatMap((step) => stepContentProblems(step, work, stages));
}

function stepProblems(step: Step, work: StagedWork, type: StagedType, known: ReadonlyMap<string, Step>): string[] {
  const key = keyOf(step);
  const unknown = (step.after ?? []).filter((other) => !known.has(other));
  return [
    ...placeProblems(key, step, work, type),
    ...unknown.map((other) => `Step ${key}: waits for unknown step ${other}`),
  ];
}

type Steps = ReadonlyMap<string, Step>;

const planned = (steps: Steps, part: string | undefined, stage: string): string[] => {
  const key = keyOf(part === undefined ? { stage } : { part, stage });
  return steps.has(key) ? [key] : [];
};

function previousOf(steps: Steps, work: StagedWork, stages: readonly string[]): ReadonlyMap<string, string> {
  return new Map(
    [...steps].flatMap(([key, { part, stage }]) => {
      const earlier = stages.slice(0, stages.indexOf(stage)).toReversed();
      const [previous] = around(work, part).flatMap((section) =>
        earlier.flatMap((one) => planned(steps, section, one)),
      );
      return previous === undefined ? [] : [[key, previous] as const];
    }),
  );
}

/** The steps each step waits for, by the rules that need no words in the record. Each leads to an earlier stage, or to a deeper part in the same stage. */
function waitsOf(steps: Steps, work: StagedWork, previous: ReadonlyMap<string, string>): Graph {
  const waits = new Map([...steps].map(([key, step]) => [key, new Set(step.after)]));
  for (const [key, { part, stage }] of steps) {
    const before = previous.get(key);
    if (before !== undefined) waits.get(key)?.add(before);
    // In the same stage, the parts inside something come before it, so the whole record comes last.
    const [outer] = around(work, part)
      .slice(1)
      .flatMap((section) => planned(steps, section, stage));
    if (outer !== undefined) waits.get(outer)?.add(key);
  }
  return new Map(Array.from(waits, ([key, others]) => [key, Array.from(others).toSorted(byCharacter)]));
}

/**
 * For each step of a part the one of the whole that its extension has it wait for. Somebody can plan it to wait for nothing else,
 * and then it doesn't.
 */
function wholeOf(steps: Steps, previous: ReadonlyMap<string, string>, stages: readonly Stage[]): Map<string, string> {
  const waiting = new Set(stages.filter((one) => one.parts_wait_for === 'whole').map(({ id }) => id));
  return new Map(
    Array.from(steps).flatMap(([key, { part, stage, after }]) => {
      const before = previous.get(keyOf({ stage }));
      const isWaiting = part !== undefined && waiting.has(stage) && after?.length !== 0;
      return isWaiting && before !== undefined ? [[key, before] as const] : [];
    }),
  );
}

/** What each step waits for by its plan, and for this one of the whole because its extension says so. */
const withWhole = (own: Graph, whole: ReadonlyMap<string, string>): Graph =>
  new Map(
    Array.from(own, ([key, others]) => {
      const also = whole.get(key);
      return [key, also === undefined || others.includes(also) ? others : [...others, also].toSorted(byCharacter)];
    }),
  );

/**
 * The same `whole` without what leads a step that is done back to itself. It was done without that, so the plan it was done by
 * stays, whatever its extension says since.
 */
function withoutCircles(steps: Steps, own: Graph, whole: ReadonlyMap<string, string>): ReadonlyMap<string, string> {
  const isDone = (key: string) => steps.get(key)?.status?.to === 'done';
  const waits = withWhole(own, whole);
  if (walk(waits).loops.length === 0) return whole;
  const groups = new Map(together(waits).flatMap((group, at) => group.map((key) => [key, at] as const)));
  return new Map([...whole].filter(([key, other]) => !isDone(key) || groups.get(key) !== groups.get(other)));
}

/** What to do about steps that each wait for the next one. One of them is planned to, or its extension has it wait. */
function circleProblem(
  loop: readonly string[],
  { steps, whole }: { steps: Steps; whole: ReadonlyMap<string, string> },
  id: string,
): Sentence {
  const [first = ''] = loop;
  const pairs = loop.map((key, i) => ({ key, next: loop[i + 1] ?? first }));
  const { key } = pairs.find((one) => whole.get(one.key) === one.next) ??
    pairs.find((one) => steps.get(one.key)?.after?.includes(one.next) === true) ?? { key: first };
  const { part, stage } = steps.get(key) ?? { stage: key };
  // In the order they would be done, so the first one comes again at the end
  const why = `Circular step dependency: ${[...loop, first].toReversed().join(' -> ')}`;
  const command = `glopper plan ${id} ${stage}${part === undefined ? '' : ` --part ${part}`} --after none`;
  return {
    page: `${why}. Ask an agent to break the loop on ${key}`,
    typed: `${why}. Break the loop on ${key}: ${command}`,
  };
}

/** A part and everything it is inside, from the inside out. Undefined is the whole record. */
export function around(work: StagedWork, part: string | undefined): (string | undefined)[] {
  if (part === undefined) return [undefined];
  return [part, ...around(work, work.parts?.find((one) => one.id === part)?.parent)];
}

/**
 * What each step is built on. The whole record waits for its parts, and a part for the whole record, but whoever makes that
 * part only looks at the whole and not at the other parts in it. So a part doesn't take those along from what it is inside.
 */
function belowOf(steps: Steps, work: StagedWork, { waits, order }: Pick<Plan, 'waits' | 'order'>): Graph {
  const below = new Map<string, readonly string[]>();
  const sectionsOf = (key: string) => around(work, steps.get(key)?.part);
  for (const key of order) {
    const own = sectionsOf(key);
    const [part] = own;
    const isBeside = (other: string) => !own.includes(steps.get(other)?.part) && !sectionsOf(other).includes(part);
    const through = (next: string) => {
      const outer = steps.get(next)?.part;
      const all = below.get(next) ?? [];
      if (outer === part || !own.includes(outer)) return all;
      return all.filter((other) => !sectionsOf(other).includes(outer) || !isBeside(other));
    };
    const next = waits.get(key) ?? [];
    below.set(key, [...new Set([...next, ...next.flatMap(through)])]);
  }
  return below;
}

/** Refuses a record whose parts or steps can't be planned like this, and names what is wrong with those steps besides. */
export function planOf(type: StagedType, work: StagedWork, besides: readonly string[] = []): Plan {
  refuse(partProblems(work));
  const steps = new Map(work.steps.map((step) => [keyOf(step), step]));
  refuse([
    ...(steps.size === work.steps.length ? [] : ['Duplicate step in the plan']),
    ...[...steps.values()].flatMap((step) => stepProblems(step, work, type, steps)),
    ...besides,
  ]);
  const previous = previousOf(steps, work, idsOf(type.stages));
  const own = waitsOf(steps, work, previous);
  const whole = withoutCircles(steps, own, wholeOf(steps, previous, type.stages));
  const waits = withWhole(own, whole);
  const { order, loops } = walk(waits);
  refuse(loops.slice(0, 1).map((loop) => circleProblem(loop, { steps, whole }, work.id)));
  const below = belowOf(steps, work, { waits, order });
  const without = whole.size > 0 ? belowOf(steps, work, { waits: own, order }) : below;
  const byExtension = new Map(
    Array.from(below, ([key, others]) => [key, others.filter((one) => without.get(key)?.includes(one) !== true)]),
  );
  return { steps, waits, below, byExtension, previous, order };
}
