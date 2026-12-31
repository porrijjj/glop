/** Takes an optional stage out of what is planned for a record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { saveSteps } from './save-plan.ts';
import { shownStaged } from './shown-step.ts';
import { stagedGoingOn, titleOf } from './staged-here.ts';
import { stageCalled } from './step-called.ts';
import { takenOut } from './taken-out.ts';

export const unplan: Changes<typeof calls.unplan> = (now, { name, stage: called }, all) => {
  const own = stagedGoingOn(now, name);
  const { saved, here, type, current } = own;
  const stage = stageCalled(now, own, called);
  const title = titleOf({ here, work: current.work }, { stage });
  if (type?.optional.includes(stage) !== true)
    throw new Refused(`${title} is required for every ${type?.name ?? saved.stagedType} and cannot be removed`);
  const part = [...saved.parts.values()].find(({ steps }) => steps.some((one) => one.stage === stage));
  if (part) throw new Refused(`Part ${part.name} uses stage ${title}. Remove it from that part first`);
  const kept = takenOut(now, own, (step) => step === stage);
  const steps = saved.text.steps.filter((one) => one.stage !== stage);
  const isNew = saveSteps(now, own, steps, all);
  return (after) => ({ ...shownStaged(saved.id)(after), isNew, kept });
};
