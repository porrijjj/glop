/** Asks where an asset and its steps stand, and says it in the words of the answer sheet. */
import { assetStatus } from '#backend/rules/asset.ts';
import { addressOf, handedIn } from '#backend/rules/files.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { approvalProblems, notesOn } from '#backend/rules/notes.ts';
import { fileOutcome, fileWorkflow, reviewOutcome, validationOutcome } from '#backend/rules/outcomes.ts';
import type { Area, Asset } from '#backend/rules/shapes.ts';
import { workflowOf, type StepWorkflow } from '#backend/rules/steps.ts';
import { besideArea, projectTagProblems, tagsByGroup } from '#backend/rules/tags.ts';
import { toolsFor, validationsFor } from '#backend/rules/validations.ts';

/** The sheet leaves out what is empty, while the rules always say it. */
const filled = (values: Readonly<Record<string, object>>) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => Object.keys(value).length > 0));

function stepAnswer(area: Area, asset: Asset, found: StepWorkflow) {
  const { step, workflow, revision, waiting, reopened, unchosen } = found;
  const validations = validationsFor(area, asset, step);
  const files = handedIn(step).map(addressOf);
  return {
    ...filled({
      reopened: idsOf(reopened),
      unchosen: Object.fromEntries(unchosen.map(({ group, tags }) => [group.id, idsOf(tags)])),
    }),
    status: workflow,
    revision,
    waiting,
    validations: Object.fromEntries(validations.map((one) => [one.id, validationOutcome(one, found) ?? null])),
    tools: idsOf(toolsFor(area, asset, step)),
    reviewed: reviewOutcome(found) ?? null,
    files: Object.fromEntries(
      files.map((file) => [
        file,
        { status: fileWorkflow(validations, found, file), outcome: fileOutcome(validations, found, file) ?? null },
      ]),
    ),
    notes: notesOn(area, asset, found),
    ...(step.report && { undercuts: approvalProblems(area, asset, found) }),
  };
}

export interface AssetQuestion {
  readonly area: Area;
  readonly tags: Formats['tags'] | null;
  readonly asset: Asset;
  readonly team?: Formats['team'] | null;
}

export function askAsset({ area, tags, asset, team }: AssetQuestion) {
  const steps = workflowOf(area, asset, team?.team ?? []);
  const own = tags ? besideArea(area, tags).own : undefined;
  const { status, stage, stages } = assetStatus(area, asset, steps);
  return {
    status,
    stage,
    stages: stages.map(({ workflow, unchosen, ...rest }) =>
      Object.assign(
        rest,
        workflow ? { status: workflow } : { optional: true },
        filled({ unchosen: unchosen.map((one) => one.group.id) }),
      ),
    ),
    steps: Object.fromEntries(Array.from(steps, ([key, found]) => [key, stepAnswer(area, asset, found)])),
    tags: tagsByGroup(area, asset, own),
    problems: own ? projectTagProblems(own, asset) : [],
  };
}
