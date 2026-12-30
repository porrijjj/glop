/** Changes which stages a record goes through, and what its steps wait for. */
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { StagedWork } from '#backend/files/formats.ts';
import type { calls } from '#calls/list.ts';
import { stagedGoingOn, planned, titleOf } from './staged-here.ts';
import { choose } from './choose.ts';
import { savePart, saveSteps } from './save-plan.ts';
import { shownStaged } from './shown-step.ts';
import { stageCalled, stepCalled } from './step-called.ts';
import { takenOut } from './taken-out.ts';

type Steps = StagedWork['steps'];

/**
 * These steps with one that waits for others, or for what it waited for before. With `isHeld` its extension has it wait for the
 * whole too, and then it says so when it waits for nothing.
 */
function waiting(steps: Steps, stage: string, after: readonly string[] | undefined, isHeld: boolean): Steps {
  const known = steps.find((one) => one.stage === stage);
  const { after: before, ...line } = known ?? { stage };
  const waits = after ?? before;
  const step = { ...line, ...(waits && (waits.length > 0 || isHeld) && { after: [...new Set(waits)] }) };
  return known ? steps.map((one) => (one === known ? step : one)) : [...steps, step];
}

export const plan: Changes<typeof calls.plan> = (now, takes, all) => {
  const own = stepCalled(now, takes, 'plan');
  const { saved, key, step } = own;
  const { stage, part = '' } = step;
  const steps = Array.from(planned(own), ([id, one]) => ({ id, name: titleOf(own, one) }));
  const after = takes.after?.map((called) => choose(steps, called, `a step of ${saved.text.name}`).id);
  const of = saved.parts.get(part);
  const isHeld = of !== undefined && own.type.stages.some((one) => one.id === stage && one.parts_wait_for === 'whole');
  const isNew = of
    ? savePart(now, own, part, { ...of, steps: waiting(of.steps, stage, after, isHeld) }, all)
    : saveSteps(now, own, waiting(saved.text.steps, stage, after, isHeld), all);
  const isLifted = (after ?? step.after)?.length === 0;
  return (shown) => ({
    ...shownStaged(saved.id)(shown),
    step: key,
    isNew,
    ...(isHeld && { waitsForWhole: !isLifted }),
  });
};

export const unplan: Changes<typeof calls.unplan> = (now, { name, stage: called }, all) => {
  const own = stagedGoingOn(now, name);
  const { saved, here, type, current } = own;
  const stage = stageCalled(now, own, called);
  const title = titleOf({ here, work: current.work }, { stage });
  if (type?.optional.includes(stage) !== true)
    throw new Refused(`${title} is required for every ${type?.name ?? saved.stagedType} and cannot be removed`);
  const part = [...saved.parts.values()].find(({ steps }) => steps.some((one) => one.stage === stage));
  if (part) throw new Refused(`Part ${part.name} uses stage ${title}. Remove it from that part first`);
  const kept = takenOut(own, (step) => step === stage);
  const steps = saved.text.steps.filter((one) => one.stage !== stage);
  const isNew = saveSteps(now, own, steps, all);
  return (after) => ({ ...shownStaged(saved.id)(after), isNew, kept });
};
