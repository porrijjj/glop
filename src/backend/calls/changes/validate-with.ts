import type { StepHere } from './step-called.ts';

/** The command that has a tool decide, with its step where that isn't the only one. */
export function validateWith({ saved, type, step: { stage, part } }: StepHere, validation?: string): string {
  const isOnly = type.stages.length === 1 && part === undefined;
  return [
    'glopper validate',
    saved.id,
    ...(validation === undefined ? [] : [validation]),
    ...(isOnly ? [] : [`--stage ${stage}`]),
    ...(part === undefined ? [] : [`--part ${part}`]),
  ].join(' ');
}
