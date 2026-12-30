/** What a fork begins with of what was planned for its origin. */
import type { Part, StagedWork } from '#backend/files/formats.ts';
import { keyOf } from '#backend/rules/plan.ts';

type Steps = StagedWork['steps'];
type Parts = ReadonlyMap<string, Part>;

/** The parts with one of these stages, and what those are inside, each without its other stages. */
export function partsFor(parts: Parts, stages: readonly string[]): Parts {
  const own = Array.from(parts, ([id, part]) => {
    const steps = part.steps.filter(({ stage }) => stages.includes(stage));
    return [id, { ...part, steps }] as const;
  });
  const kept = new Set<string>();
  const keep = (id: string | null) => {
    if (id === null || kept.has(id)) return;
    kept.add(id);
    keep(parts.get(id)?.parent ?? null);
  };
  for (const [id, { steps }] of own) if (steps.length > 0) keep(id);
  const left = new Map(own.filter(([id]) => kept.has(id)));
  const keys = keysOf(stages, left);
  return new Map(Array.from(left, ([id, part]) => [id, { ...part, steps: part.steps.map(waitingIn(keys)) }]));
}

const keysOf = (stages: readonly string[], parts: Parts): ReadonlySet<string> =>
  new Set([
    ...stages,
    ...Array.from(parts, ([part, { steps }]) => steps.map(({ stage }) => keyOf({ part, stage }))).flat(),
  ]);

/** The step waits only for those that the fork has too. For what it has from below, all of it waits. */
const waitingIn =
  (keys: ReadonlySet<string>) =>
  ({ stage, after }: Steps[number]): Steps[number] => {
    const left = after?.filter((one) => keys.has(one)) ?? [];
    return { stage, ...((left.length > 0 || after?.length === 0) && { after: left }) };
  };

/** The steps of the whole for these stages, each as it was planned. */
export const stepsLike = (steps: Steps, stages: readonly string[], parts: Parts): Steps =>
  stages.map((stage) => steps.find((one) => one.stage === stage) ?? { stage }).map(waitingIn(keysOf(stages, parts)));
