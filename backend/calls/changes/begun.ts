import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import type { StepHere } from './step-called.ts';

/** What an asset says about itself, with a line for a stage that begins only now. */
export function begun({ saved, step: { stage, part } }: StepHere, all: Change): formats.Asset {
  const { place, text } = saved;
  const isPlanned = ({ steps }: formats.Asset) => part !== undefined || steps.some((one) => one.stage === stage);
  if (isPlanned(text)) return text;
  const planning = (before: formats.Asset) => ({ ...before, steps: [...before.steps, { stage }] });
  all.edit(formats.asset, textOf('assets', place), planning);
  return planning(text);
}
