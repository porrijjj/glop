/** What is saved with a status that somebody sets for a step. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { filesNow, givenFor, type Moved, resultsSeen, rulesFor } from './given-now.ts';
import { ANYBODY, type OwnSetter, reviewerOf } from './reviewer.ts';
import { shownBy } from './shown-by.ts';
import { signedBy } from './signed.ts';
import type { Setting } from './status-called.ts';
import type { StepHere } from './step-called.ts';
import { withNote } from './with-note.ts';

type Takes = TakesOf<'move'>;
interface Set {
  readonly event: Moved;
  readonly setter: OwnSetter;
  readonly evidence: ReturnType<typeof shownBy>;
}

function reviewed(now: Before, own: StepHere, setting: Setting, takes: Takes, all: Change): Set {
  const { found, to, overridden } = setting;
  const { who, kind, setter } = reviewerOf(now, own, setting, takes);
  const evidence = shownBy(own, takes, all);
  const event: Moved = {
    what: 'moved',
    who,
    step: own.key,
    to,
    ...(takes.note !== undefined && { note: takes.note }),
    given: givenFor(found, to),
    ...(to === 'done' && rulesFor(own, true)),
    user_type: kind,
    ...resultsSeen(own, found),
    ...(overridden && { overridden }),
    ...(evidence.length > 0 && { evidence }),
  };
  return { event, setter, evidence };
}

export function setBy(now: Before, own: StepHere, setting: Setting, takes: Takes, all: Change): Set {
  const { found, to, isReview } = setting;
  if (isReview) return reviewed(now, own, setting, takes, all);
  const said = to === 'in review' ? { ...withNote(now, takes), who: signedBy(now, takes) } : withNote(now, takes);
  const event: Moved = {
    what: 'moved',
    ...said,
    step: own.key,
    to,
    ...((to === 'in review' || to === 'done') && { given: givenFor(found, to), ...filesNow(found) }),
    ...(to === 'done' && rulesFor(own, false)),
  };
  return { event, setter: ANYBODY, evidence: [] };
}
