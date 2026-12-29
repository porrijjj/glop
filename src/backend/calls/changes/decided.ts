/** Saves what a tool found that Glopper ran. */
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { decide } from '#calls/steps.ts';
import { foundByTool, isSameFound } from './found-by-tool.ts';
import { aboutNow } from './given-now.ts';
import { refuseGone } from './looked-at.ts';
import { shownStep } from './shown-step.ts';
import { signedIfKnown } from './signed.ts';
import { addEvent } from './step-event.ts';
import { stepValidated } from './step-validated.ts';

/** Saves all of it, or nothing when the files are others by now than those the tool looked at. */
export const decided: Changes<typeof decide> = (now, takes, all) => {
  const { own, found } = stepValidated(now, takes);
  const { saved, key } = own;
  if (found.revision !== takes.revision)
    throw new Refused('The files changed while it ran. Run glopper validate again');
  refuseGone(own, found, takes.validation);

  const said = foundByTool(own, takes, all);
  const before = found.results.filter((one) => one.validation === takes.validation);
  if (isSameFound(before, said)) return shownStep(saved.id, key, false);

  const signed = signedIfKnown(now, takes);
  for (const one of said) {
    const event = Object.assign({ what: 'validated', ...signed, step: key, about: aboutNow(found) } as const, one);
    addEvent(now, own, { event, id: undefined, fresh: one.evidence ?? [] }, all);
  }
  return shownStep(saved.id, key, true);
};
