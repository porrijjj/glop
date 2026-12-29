import { atStep } from '#backend/calls/shown/at-step.ts';
import type { StepHere } from './step-called.ts';

/** The command that has a tool decide, with its step where that isn't the only one. */
export const validateWith = ({ saved, type, step }: StepHere, validation?: string): string =>
  ['glopper validate', saved.id, ...(validation === undefined ? [] : [validation]), ...atStep(type, step)].join(' ');
