import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { refuseUnearned } from './approvable.ts';
import { judgedStep, shownBy } from './judged.ts';
import { shownStep } from './shown-step.ts';
import { signedBy, userTypeOf } from './signed.ts';
import { addEvent, sentBefore } from './step-event.ts';

export const review: Changes<typeof calls.review> = (now, takes, all) => {
  const who = signedBy(now, takes);
  const before = sentBefore(now, takes, 'reviewed');
  if (before) return before;

  const own = judgedStep(now, takes);
  const { saved, key, names, results, reviews, unsigned } = own;
  const { verdict, finding } = takes;
  const isApproval = verdict === 'approved';
  const evidence = shownBy(own, takes, all);
  const event = {
    what: 'reviewed',
    who,
    ...names,
    ...(reviews.length > 0 && { follows: reviews }),
    verdict,
    finding,
    user_type: userTypeOf(now, who, takes.userType),
    // What is signed off for these files already stays so
    results: isApproval && unsigned.length > 0 ? unsigned : results.map(({ id }) => id),
    ...(evidence.length > 0 && { evidence }),
  } as const;
  const after = addEvent(now, own, { event, id: takes.id, fresh: evidence }, all);
  if (isApproval) refuseUnearned(own, after);
  return shownStep(saved.id, key, true);
};
