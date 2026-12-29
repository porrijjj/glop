import type { Changes } from '#backend/calls/does.ts';
import { isSaid } from '#backend/files/same-result.ts';
import { whoOf } from '#backend/files/who.ts';
import type { calls } from '#calls/list.ts';
import { aboutNow } from './given-now.ts';
import { refuseGone, refuseOther } from './looked-at.ts';
import { saidBy } from './result-about.ts';
import { sentBefore, shownStep } from './shown-step.ts';
import { addEvent } from './step-event.ts';
import { stepValidated } from './step-validated.ts';

export const result: Changes<typeof calls.result> = (now, takes, all) => {
  const before = sentBefore(now, takes, 'validated');
  if (before) return before;

  const { own, found } = stepValidated(now, takes);
  const { saved, key } = own;
  refuseOther(own, found, takes.revision);

  const { said, signed, evidence } = saidBy(now, own, takes, all);
  refuseGone(own, found, said.validation);
  if (isSaid(found.results, said, signed.who && whoOf(signed.who))) return shownStep(saved.id, key, false);

  const event = { what: 'validated', ...signed, step: key, about: aboutNow(found), ...said } as const;
  addEvent(now, own, { event, id: takes.id, fresh: evidence }, all);
  return shownStep(saved.id, key, true);
};
