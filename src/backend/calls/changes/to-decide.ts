/** Which automatic validations of a step a tool has to decide, and what each tool is asked. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Tool, Validation } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { deciding, lacksResult, validationsFor, whyNoneDone, whyWrong } from '#backend/rules/validations.ts';
import { whyUnseen } from './looked-at.ts';
import { addressesOf, questionFor } from './question-for.ts';
import type { StepHere } from './step-called.ts';
import { stepValidated } from './step-validated.ts';
import { validationMeant } from './validation-meant.ts';

type AtStep = Parameters<typeof stepValidated>[1];
interface Takes extends AtStep {
  /** The only one to run, also when it has a result already. */
  readonly validation?: string | undefined;
}

interface Decision {
  readonly validation: Validation;
  readonly tool: Tool;
}

/** The one that somebody names, or all without a result that still counts. */
function wanted(own: StepHere, { results }: StepWorkflow, called: string | undefined): Decision[] {
  const { type, work, step, title, saved } = own;
  const all = validationsFor(type, work, step);
  const about = `${title} of ${saved.text.name}`;
  const decisions = all.flatMap((validation) => {
    const tool = deciding(validation, type.tools);
    return tool ? [{ validation, tool }] : [];
  });
  if (called !== undefined) {
    const { id, name } = validationMeant(own, called);
    const named = decisions.filter(({ validation }) => validation.id === id);
    if (named.length === 0)
      throw new Refused(`${name} is not decided automatically by a tool. Record your finding with glopper result`);
    return named;
  }
  if (decisions.length === 0) {
    const why = whyNoneDone(type); // then nobody can tell whether there are any
    throw new Refused(why.length > 0 ? why : `${about} has no validations decided automatically by a tool`);
  }
  return decisions.filter(({ validation }) => lacksResult(validation, step, results));
}

export function toDecide(now: Now, takes: Takes) {
  const { own, found } = stepValidated(now, takes);
  const { step, saved, here, key } = own;
  return {
    /** The very files, whatever somebody attaches meanwhile. */
    at: {
      name: saved.id,
      stage: step.stage,
      ...(step.part !== undefined && { part: step.part }),
      revision: found.revision,
    },
    record: saved.id,
    key,
    extension: here.extension.id,
    addresses: addressesOf(own),
    all: wanted(own, found, takes.validation).map(({ validation, tool }) => ({
      validation,
      tool: tool.id,
      question: questionFor(own, found, validation),
      /** Why nobody can answer it, or nothing. */
      unanswerable: whyWrong(own.type, validation) ?? whyUnseen(own, found, [validation]),
    })),
  };
}
