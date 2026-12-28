import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { refuseUnearned, signedOff } from './approvable.ts';
import { judgedByNow } from './judged-by.ts';
import { judgedStep, shownBy } from './judged.ts';
import { sentBefore, shownStep } from './shown-step.ts';
import { signedBy, userTypeOf } from './signed.ts';
import { addEvent } from './step-event.ts';

export const review: Changes<typeof calls.review> = (now, takes, all) => {
  const who = signedBy(now, takes);
  const before = sentBefore(now, takes, 'reviewed');
  if (before) return before;

  const own = judgedStep(now, takes);
  const { saved, key, names, results, reviews, type } = own;
  const { verdict, finding } = takes;
  const userType = userTypeOf(now, who, takes.userType);
  const { by } = type.approval;
  if (!by.includes(userType)) throw new Refused(`${key}: review must be by ${by.join(' or ')}`);
  const isApproval = verdict === 'approved';
  const evidence = shownBy(own, takes, all);
  const event = {
    what: 'reviewed',
    who,
    ...names,
    ...(reviews.length > 0 && { follows: reviews }),
    verdict,
    finding,
    user_type: userType,
    results: isApproval ? signedOff(own) : results.map(({ id }) => id),
    ...(evidence.length > 0 && { evidence }),
    ...(isApproval && { judged_by: judgedByNow(own) }),
  } as const;
  const after = addEvent(now, own, { event, id: takes.id, fresh: evidence }, all);
  if (isApproval) refuseUnearned(own, after);
  return shownStep(saved.id, key, true);
};
