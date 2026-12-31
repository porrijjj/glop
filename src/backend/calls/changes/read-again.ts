/** Reads the files that Done relies on once more, since a program can change one and leave its size and date as they were. */
import { Refused } from '#backend/cache/refused.ts';
import { Outdated } from '#backend/calls/latest.ts';
import type { Known } from '#backend/files/asked-for.ts';
import { isGone } from '#backend/files/shut.ts';
import { refusedAt } from '#backend/files/write.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { reliedOn } from './relied-on.ts';
import type { StepHere } from './step-called.ts';

/** Whether there is something else in a file than what was taken in. */
function isOther(own: StepHere, place: string, { print }: Known): boolean {
  const [known, now] = [own.look(place), print(place)];
  if (!known || !now) return false;
  if (!('code' in now)) return now.sha256 !== known.sha256 && !(now.isPointer && known.toDownload !== undefined);
  if (isGone(now)) return false; // that shows without reading it
  throw refusedAt(place, now);
}

/** Refuses Done when any of them is something else by now. They are taken in again then, so whoever looks at them next sees that. */
export function refuseOtherContent(own: StepHere, found: StepWorkflow, known: Known): void {
  const others = [...reliedOn(own, found)].filter((place) => isOther(own, place, known));
  if (others.length === 0) return;
  const why = `Nothing was saved because file contents changed: ${others.join(', ')}. Look at the current files first`;
  throw new Outdated(others, new Refused(why));
}
