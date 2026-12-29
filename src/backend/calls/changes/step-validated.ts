/** The step that a result is about, whoever or whatever says it. */
import type { Now } from '#backend/cache/now.ts';
import { refuseEmpty } from './looked-at.ts';
import { standingAt } from './staged-here.ts';
import { stepCalled } from './step-called.ts';

/** With its files as they are now, and where it stands. One without files is refused. */
export function stepValidated(now: Now, takes: Parameters<typeof stepCalled>[1]) {
  const own = stepCalled(now, takes, 'validate');
  const found = standingAt(now, own, own.step);
  refuseEmpty(own);
  return { own: { ...own, step: found.step }, found };
}
