/** Says where one step of an asset stands, in the words of the answer sheet. */
import { addressOf, handedIn } from '#backend/rules/files.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { approvalProblems, notesOn } from '#backend/rules/notes.ts';
import { fileOutcome, fileWorkflow, reviewOutcome, validationOutcome } from '#backend/rules/outcomes.ts';
import type { Asset, AssetType } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/steps.ts';
import { toolsFor, validationsFor } from '#backend/rules/validations.ts';

/** The sheet leaves out what is empty, while the rules always say it. */
export const filled = (values: Readonly<Record<string, object>>) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => Object.keys(value).length > 0));

export function stepAnswer(type: AssetType, asset: Asset, found: StepWorkflow) {
  const { step, workflow, waiting, reopened, unchosen } = found;
  const validations = validationsFor(type, asset, step);
  const files = handedIn(step).map(addressOf);
  return {
    ...filled({
      reopened: idsOf(reopened),
      unchosen: Object.fromEntries(unchosen.map(({ group, tags }) => [group.id, idsOf(tags)])),
    }),
    status: workflow,
    waiting,
    validations: Object.fromEntries(validations.map((one) => [one.id, validationOutcome(one, found) ?? null])),
    tools: idsOf(toolsFor(type, asset, step)),
    reviewed: reviewOutcome(found) ?? null,
    files: Object.fromEntries(
      files.map((file) => [
        file,
        { status: fileWorkflow(validations, found, file), outcome: fileOutcome(validations, found, file) ?? null },
      ]),
    ),
    notes: notesOn(type, asset, found),
    ...(step.report && { undercuts: approvalProblems(type, asset, found) }),
  };
}
