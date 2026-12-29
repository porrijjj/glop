/** Whose reviews matter to a step, since they can hold notes for whoever goes on. */
import type { Graph } from './graph.ts';
import { around, planOf, withMissing } from './plan.ts';
import type { StagedWork, StagedType } from './shapes.ts';
import { hasFiles, type StepWorkflow } from './step.ts';

/**
 * For each step those it waits for, those of the stage it goes on from that are about the same section, what it is inside or
 * what is inside it, and those of its own stage that are about what is inside it.
 */
export function beforeOf(type: StagedType, work: StagedWork): Graph {
  const { steps, previous, waits } = planOf(type, work);
  const all = Array.from(steps, ([key, { part, stage }]) => ({ key, part, stage, sections: around(work, part) }));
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

/** Those of them that are done now, for the steps of `workflowOf`. */
export function doneBefore(type: StagedType, work: StagedWork, found: ReadonlyMap<string, StepWorkflow>): Graph {
  const own = beforeOf(type, work);
  const whole = beforeOf(type, withMissing(type, work));
  return new Map(
    Array.from(found, ([key, { step }]) => [
      key,
      ((hasFiles(step) ? own : whole).get(key) ?? []).filter((other) => found.get(other)?.workflowProgress === 'done'),
    ]),
  );
}
