import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import type { StepHere } from './step-called.ts';

/** What a record says about itself, with a line for a stage that begins only now. */
export function begun({ saved, step: { stage, part } }: StepHere, all: Change): formats.StagedWork {
  const { place, text, type } = saved;
  const isPlanned = ({ steps }: formats.StagedWork) => part !== undefined || steps.some((one) => one.stage === stage);
  if (isPlanned(text)) return text;
  const planning = (before: formats.StagedWork) => ({ ...before, steps: [...before.steps, { stage }] });
  all.edit(formats.staged(type), textOf(place), planning);
  return planning(text);
}
