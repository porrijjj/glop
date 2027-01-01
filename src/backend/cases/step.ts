import { addressOf, attachedTo } from '#backend/rules/files.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { needsOf } from '#backend/rules/notes.ts';
import { fileOutcome } from '#backend/rules/outcomes.ts';
import type { StagedWork, StagedType } from '#backend/rules/shapes.ts';
import { onPage } from '#backend/rules/sentence.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { outcomeOf, toolsFor, validationsFor } from '#backend/rules/validations.ts';

/** Where one step of a record stands. */
export function stepAnswer(type: StagedType, asset: StagedWork, found: StepWorkflow) {
  const { step, revision, workflowProgress, waiting, since, unchosen, results } = found;
  const validations = validationsFor(type, asset, step);
  return {
    workflowProgress,
    revision,
    waiting,
    ...(workflowProgress === 'changed' && { since }),
    unchosen: Object.fromEntries(unchosen.map(({ property, choices }) => [property.id, idsOf(choices)])),
    validations: Object.fromEntries(validations.map((one) => [one.id, outcomeOf(one, results) ?? 'none'])),
    tools: idsOf(toolsFor(type, asset, step)),
    files: Object.fromEntries(
      attachedTo(step).map((file) => [addressOf(file), fileOutcome({ type, work: asset }, found, file) ?? 'none']),
    ),
    needs: needsOf({ type, work: asset, found, gone: [] }).map(onPage),
  };
}
