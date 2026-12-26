/** What of an open asset somebody looks at: Details, or a stage and one of its subtabs. */
import type { ComponentType } from 'react';
import type { Place } from '#page/data/address.ts';
import { type Asset, type Stage, stepsAt } from '#page/views/steps.ts';
import { type Holds, Main, Parts, Validations } from './stage-open.tsx';

interface Subtab {
  readonly id: string;
  readonly name: string;
  readonly isIn: (stage: Stage, parts: Holds['parts']) => boolean;
  readonly Code: ComponentType<Holds>;
}

export const DETAILS = { id: 'details', name: 'Details' } as const;

/** In their order. The first is in every stage, and an address that names none means it. */
const FIRST: Subtab = { id: 'main', name: 'Main', isIn: () => true, Code: Main };
const SUBTABS: readonly Subtab[] = [
  FIRST,
  { id: 'validations', name: 'Validations', isIn: ({ reviewable }) => reviewable, Code: Validations },
  { id: 'parts', name: 'Parts', isIn: (_, parts) => parts.length > 0, Code: Parts },
];

/** What an address says of a subtab. */
export const saidOf = (sub: Subtab): string | undefined => (sub === FIRST ? undefined : sub.id);

/** None for Details. An address that says no stage somebody has started opens the furthest with something to see. */
export function openAt(asset: Asset, { step, sub: said }: Pick<Place, 'step' | 'sub'>) {
  const { stages, opens } = asset;
  const stage =
    stages.find(({ id, started }) => started && String(id) === step) ?? stages.find(({ id }) => id === opens);
  if (!stage || said === DETAILS.id) return null;
  const steps = stepsAt(asset, stage);
  const subs = SUBTABS.filter(({ isIn }) => isIn(stage, steps.parts));
  const sub = subs.find(({ id }) => id === said) ?? FIRST;
  return { stage, holds: { stage, ...steps }, subs, sub, at: `${String(stage.id)}/${sub.id}` };
}
