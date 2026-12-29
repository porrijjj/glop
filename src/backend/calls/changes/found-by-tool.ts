/** What a tool that Glopper ran found, as the results it saves. */
import type { Changes } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { newId } from '#backend/files/ids.ts';
import type { Result } from '#backend/rules/shapes.ts';
import { validationsFor } from '#backend/rules/validations.ts';
import type { decide } from '#calls/steps.ts';
import { fileOf } from './file-called.ts';
import { shownBy } from './shown-by.ts';
import type { StepHere } from './step-called.ts';
import { reachOf } from './validation-called.ts';

type Takes = Parameters<Changes<typeof decide>>[1];
type Said = Pick<Result, 'file' | 'outcome' | 'finding' | 'evidence' | 'looks_at'> & {
  readonly tool?: { readonly id: string };
};

/** A tool says the same whoever runs it, and whatever version its extension has. About more or fewer files it isn't the same. */
const inWords = (all: readonly Said[]) =>
  all
    .map(({ file, outcome, finding, evidence, looks_at, tool }) =>
      JSON.stringify([file, outcome, finding, evidence, looks_at, tool?.id]),
    )
    .toSorted()
    .join('\n');

export const isSameFound = (one: readonly Said[], other: readonly Said[]): boolean => inWords(one) === inWords(other);

/** One for each file it names, all of the same run. */
export function foundByTool(own: StepHere, { validation, tool, results }: Takes, all: Change) {
  const { type, work, step } = own;
  const run = newId();
  const reach = reachOf(validationsFor(type, work, step).filter(({ id }) => id === validation));
  return results.map(({ evidence: made, file, outcome, finding }) => {
    const evidence = shownBy(own, { evidence: made }, all);
    return {
      ...reach,
      validation,
      ...(file !== undefined && fileOf(step, file)),
      outcome,
      finding,
      ...(evidence.length > 0 && { evidence }),
      tool: { ...tool, run },
    };
  });
}
