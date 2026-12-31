/** Changes which stages a record goes through, and what its steps wait for and use. */
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { planned, titleOf } from './staged-here.ts';
import { choose } from './choose.ts';
import { savePart, saveSteps } from './save-plan.ts';
import { shownStaged } from './shown-step.ts';
import { stepCalled } from './step-called.ts';
import { usesCalled } from './used-called.ts';
import { withPlan } from './with-plan.ts';

export const plan: Changes<typeof calls.plan> = (now, takes, all) => {
  const own = stepCalled(now, takes, 'plan');
  const { saved, key, step } = own;
  const { stage, part = '' } = step;
  const steps = Array.from(planned(own), ([id, one]) => ({ id, name: titleOf(own, one) }));
  const after = takes.after?.map((called) => choose(steps, called, `a step of ${saved.text.name}`).id);
  const uses = takes.uses && usesCalled(now, own, stage, takes.uses);
  const of = saved.parts.get(part);
  const isHeld = of !== undefined && own.type.stages.some((one) => one.id === stage && one.parts_wait_for === 'whole');
  const isNew = of
    ? savePart(now, own, part, { ...of, steps: withPlan(of.steps, stage, { after, uses }, isHeld) }, all)
    : saveSteps(now, own, withPlan(saved.text.steps, stage, { after, uses }, isHeld), all);
  const isLifted = (after ?? step.after)?.length === 0;
  return (shown) => ({
    ...shownStaged(saved.id)(shown),
    step: key,
    isNew,
    ...(isHeld && { waitsForWhole: !isLifted }),
  });
};
