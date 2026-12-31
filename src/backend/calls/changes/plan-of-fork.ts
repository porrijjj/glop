/** What a fork begins with of what is planned for its origin, from its first own stage on. */
import type { Part, StagedWork } from '#backend/files/formats.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { keyUsed, standingIn } from '#backend/rules/uses.ts';
import { planned, type StagedHere } from './staged-here.ts';

type Steps = StagedWork['steps'];
type Parts = ReadonlyMap<string, Part>;

/** The parts with one of these stages, and what those are inside, each without its other stages. */
function partsWith(parts: Parts, stages: readonly string[]): Parts {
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
  return new Map(own.filter(([id]) => kept.has(id)));
}

/**
 * What is planned for its own stages and for those of its parts. A step waits only for others that the fork has too. It uses what
 * it is made from, but not the files that stand for its own, since those are what somebody makes again.
 */
export function plannedFrom(origin: StagedHere, before: readonly string[], own: readonly string[]) {
  const { saved, type } = origin;
  const steps = planned(origin);
  const parts = partsWith(saved.parts, own);
  const keys = new Set([
    ...before,
    ...own,
    ...Array.from(parts, ([part, all]) => all.steps.map(({ stage }) => keyOf({ part, stage }))).flat(),
  ]);
  const like = (key: string, stage: string): Steps[number] => {
    const { after, ...step } = steps.get(key) ?? { stage };
    const waits = after?.filter((one) => keys.has(one)) ?? [];
    const same = new Set(standingIn(type, step).map(keyUsed));
    const uses = (step.uses ?? []).filter((one) => !same.has(keyUsed(one)));
    return {
      stage,
      ...((waits.length > 0 || after?.length === 0) && { after: waits }),
      ...(uses.length > 0 && { uses: uses.map(({ id, name, step: at }) => ({ id, name, step: at })) }),
    };
  };
  return {
    steps: own.map((stage) => like(stage, stage)),
    parts: new Map(
      Array.from(parts, ([part, text]) => [
        part,
        { ...text, steps: text.steps.map(({ stage }) => like(keyOf({ part, stage }), stage)) },
      ]),
    ),
  };
}
