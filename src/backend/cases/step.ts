import { addressOf, handedIn } from '#backend/rules/files.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { approvalProblems } from '#backend/rules/notes.ts';
import { fileOutcome, fileProgress, reviewOutcome, validationOutcome } from '#backend/rules/outcomes.ts';
import type { StagedWork, StagedType } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/steps.ts';
import { toolsFor, validationsFor } from '#backend/rules/validations.ts';

/** Where one step of a record stands. */
export function stepAnswer(type: StagedType, asset: StagedWork, found: StepWorkflow) {
  const { step, revision, workflowProgress, waiting, reopened, unchosen } = found;
  const validations = validationsFor(type, asset, step);
  const files = handedIn(step).map(addressOf);
  return {
    workflowProgress,
    revision,
    waiting,
    reopened: idsOf(reopened),
    unchosen: Object.fromEntries(unchosen.map(({ property, choices }) => [property.id, idsOf(choices)])),
    validations: Object.fromEntries(validations.map((one) => [one.id, validationOutcome(one, found) ?? 'none'])),
    tools: idsOf(toolsFor(type, asset, step)),
    reviewed: reviewOutcome(found),
    files: Object.fromEntries(
      files.map((file) => [
        file,
        [fileProgress(validations, found, file), fileOutcome(validations, found, file) ?? 'none'],
      ]),
    ),
    ...(step.report && { approvalProblems: approvalProblems(type, asset, found) }),
  };
}
