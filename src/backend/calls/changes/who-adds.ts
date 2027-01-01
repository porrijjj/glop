/** Who adds a record. Somebody who joins the team needs nobody else for it. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { isCalled } from '#backend/rules/team.ts';
import { signedBy } from './signed.ts';
import { typeCalled } from './type-called.ts';

/** Whether somebody who adds a user of this name adds themselves, and nobody else. */
export const isSelf = (name: string, by: string | undefined): boolean => by === undefined || isCalled({ name }, by);

export function whoAdds(now: Before, takes: TakesOf<'add'>): void {
  if (typeCalled(now, takes.type).id !== 'user' || !isSelf(takes.name, takes.by)) signedBy(now, takes);
}
