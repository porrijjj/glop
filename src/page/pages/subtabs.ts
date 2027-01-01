/** What of the stages of an open record somebody looks at: one of them, and one of its subtabs. */
import type { ComponentType } from 'react';
import type { Inside } from '#page/data/address.ts';
import { standIns, type Workflow, type Stage, stepsAt } from '#page/views/steps.ts';
import { type Holds, Main, Parts, Validations } from './stage-open.tsx';

interface Subtab {
  readonly id: string;
  readonly name: string;
  readonly isIn: (stage: Stage, steps: Pick<Holds, 'whole' | 'parts'>) => boolean;
  readonly Code: ComponentType<Holds>;
}

/** In their order. The first is in every stage, and an address that names none means it. */
const FIRST: Subtab = { id: 'main', name: 'Main', isIn: () => true, Code: Main };
const SUBTABS: readonly Subtab[] = [
  FIRST,
  {
    id: 'validations',
    name: 'Validations',
    isIn: ({ reviewable }, { whole }) => reviewable || standIns(whole).length > 0,
    Code: Validations,
  },
  { id: 'parts', name: 'Parts', isIn: (_, { parts }) => parts.length > 0, Code: Parts },
];

/** What an address says of a subtab. */
export const saidOf = (sub: Subtab): string | undefined => (sub === FIRST ? undefined : sub.id);

/** An address that says no stage somebody has started opens the furthest with something to see, or none without one. */
export function openAt(workflow: Workflow, { step, sub: said }: Inside) {
  const { stages, opens } = workflow;
  const stage =
    stages.find(({ id, started }) => started && String(id) === step) ?? stages.find(({ id }) => id === opens);
  if (!stage) return null;
  const steps = stepsAt(workflow, stage);
  const subs = SUBTABS.filter(({ isIn }) => isIn(stage, steps));
  const sub = subs.find(({ id }) => id === said) ?? FIRST;
  return { stage, holds: { stage, ...steps }, subs, sub, at: `${String(stage.id)}/${sub.id}` };
}
