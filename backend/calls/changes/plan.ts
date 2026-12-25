/** Changes which stages an asset goes through, and what its steps wait for. */
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { Asset } from '#backend/files/formats.ts';
import type { calls } from '#calls/list.ts';
import { assetGoingOn, planned, titleOf } from './asset-here.ts';
import { choose } from './choose.ts';
import { savePart, saveSteps } from './save-plan.ts';
import { shownAsset } from './shown-step.ts';
import { stageCalled, stepCalled } from './step-called.ts';
import { takenOut } from './taken-out.ts';

type Steps = Asset['steps'];

/** These steps with one that waits for others, or for what it waited for before. */
function waiting(steps: Steps, stage: string, after: readonly string[] | undefined): Steps {
  const known = steps.find((one) => one.stage === stage);
  const { after: before = [], ...line } = known ?? { stage };
  const waits = [...new Set(after ?? before)];
  const step = { ...line, ...(waits.length > 0 && { after: waits }) };
  return known ? steps.map((one) => (one === known ? step : one)) : [...steps, step];
}

export const plan: Changes<typeof calls.plan> = (now, takes, all) => {
  const own = stepCalled(now, takes, 'plan');
  const { saved, key, step } = own;
  const { stage, part = '' } = step;
  const steps = Array.from(planned(own), ([id, one]) => ({ id, name: titleOf(own, one) }));
  const after = takes.after?.map((called) => choose(steps, called, `a step of ${saved.text.name}`).id);
  const of = saved.parts.get(part);
  const isNew = of
    ? savePart(now, own, part, { ...of, steps: waiting(of.steps, stage, after) }, all)
    : saveSteps(now, own, waiting(saved.text.steps, stage, after), all);
  return (shown) => ({ ...shownAsset(saved.id)(shown), step: key, isNew });
};

export const unplan: Changes<typeof calls.unplan> = (now, { name, stage: called }, all) => {
  const own = assetGoingOn(now, name);
  const { saved, here, current } = own;
  const stage = stageCalled(now, own, called);
  const title = titleOf({ here, asset: current.asset }, { stage });
  const type = here.area.types.find(({ id }) => id === saved.text.type);
  if (type?.optional?.includes(stage) !== true)
    throw new Refused(`${title} is required for every ${type?.name ?? saved.text.type} and cannot be removed`);
  const part = [...saved.parts.values()].find(({ steps }) => steps.some((one) => one.stage === stage));
  if (part) throw new Refused(`${part.name} goes through ${title}, so take it out of that part first`);
  const kept = takenOut(own, (step) => step === stage);
  const steps = saved.text.steps.filter((one) => one.stage !== stage);
  const isNew = saveSteps(now, own, steps, all);
  return (after) => ({ ...shownAsset(saved.id)(after), isNew, kept });
};
