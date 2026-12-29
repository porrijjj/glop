import type { Changes } from '#backend/calls/does.ts';
import { isSaid } from '#backend/files/same-result.ts';
import { whoOf } from '#backend/files/who.ts';
import type { calls } from '#calls/list.ts';
import { refuseUnseen } from './looked-at.ts';
import { saidBy } from './result-about.ts';
import { sentBefore, shownStep } from './shown-step.ts';
import { standingAt } from './staged-here.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';

export const result: Changes<typeof calls.result> = (now, takes, all) => {
  const before = sentBefore(now, takes, 'validated');
  if (before) return before;

  const own = stepCalled(now, takes, 'validate');
  const { saved, step, key } = own;
  const found = standingAt(now, own, step);
  refuseUnseen(own, found, takes.revision);

  const { said, signed, evidence } = saidBy(now, { ...own, step: found.step }, takes, all);
  if (isSaid(found.results, said, signed.who && whoOf(signed.who))) return shownStep(saved.id, key, false);

  const { files, earlier = {} } = found.given;
  const about = { files, ...(Object.keys(earlier).length > 0 && { earlier }) };
  const event = { what: 'validated', ...signed, step: key, about, ...said } as const;
  addEvent(now, own, { event, id: takes.id, fresh: evidence }, all);
  return shownStep(saved.id, key, true);
};
