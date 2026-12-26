import type { Changes } from '#backend/calls/does.ts';
import { isSame, placeOf } from '#backend/files/judgement.ts';
import type { calls } from '#calls/list.ts';
import { judgedStep, shownBy } from './judged.ts';
import { aboutOf } from './result-about.ts';
import { shownStep } from './shown-step.ts';
import { signedIfKnown } from './signed.ts';
import { addEvent, sentBefore } from './step-event.ts';

export const result: Changes<typeof calls.result> = (now, takes, all) => {
  const before = sentBefore(now, takes, 'validated');
  if (before) return before;

  const own = judgedStep(now, takes);
  const { saved, key, names, results, lastAbout } = own;
  const evidence = shownBy(own, takes, all);
  const { outcome, finding } = takes;
  const found = { ...aboutOf(own, takes), outcome, finding, ...(evidence.length > 0 && { evidence }) };
  const last = results.filter((one) => placeOf(one.result) === placeOf(found));
  if (last.length === 1 && last.every((one) => isSame(one.result, found))) return shownStep(saved.id, key, false);

  const follows = lastAbout(found);
  const event = {
    what: 'validated',
    ...signedIfKnown(now, takes),
    ...names,
    ...(follows.length > 0 && { follows }),
    ...found,
  } as const;
  addEvent(now, own, { event, id: takes.id, fresh: evidence }, all);
  return shownStep(saved.id, key, true);
};
