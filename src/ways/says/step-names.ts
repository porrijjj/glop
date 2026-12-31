/** What steps are called, also those of other work whose files they use. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Words } from './words.ts';

type Workflow = NonNullable<Given<(typeof calls.show)['gives']>['workflow']>;
type Step = Workflow['steps'][number];

/** Its stage, after the part it belongs to if it has one. */
export const nameOf = ({ stage, part }: Step, { parts }: Workflow, words: Words): string =>
  [parts.find(({ id }) => id === part)?.name ?? part ?? [], words.choice('stage', stage)].flat().join(', ');

export type Known = { readonly workflow: Workflow; readonly words: Words };

export const namesOf = (ids: readonly string[], { workflow, words }: Known) =>
  ids
    .map((id) => {
      const step = workflow.steps.find((one) => one.id === id);
      if (step) return nameOf(step, workflow, words);
      const used = workflow.steps.flatMap(({ uses = [] }) => uses).find((one) => one.step === id);
      if (used) return used.name;
      return id.includes('.') ? 'a removed part' : 'a removed stage';
    })
    .join('; ');

/** Which steps of others each of these uses, and how to look at them. */
export const usesLines = (steps: readonly Step[], asked: string | undefined, { workflow, words }: Known): string[] =>
  steps
    .filter((step) => asked === undefined || step.id === asked)
    .flatMap((step) =>
      (step.uses ?? []).map(
        ({ name, record }) => `${nameOf(step, workflow, words)} uses ${name}: glopper show ${record}`,
      ),
    );
