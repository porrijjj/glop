/** What the guides of a user have to be. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before } from '#backend/calls/does.ts';
import { forEveryone } from '#backend/files/guide.ts';
import { guidesOf, lacksGuide, whyNotLast, whyNotWithout } from '#backend/rules/guided.ts';
import type { User } from '#backend/rules/team.ts';

/** An agent works by one at least, and nobody has to choose one that every agent gets in any case. None is `before` for a new user. */
export function refuseGuides(
  { setup: { guides, whyNoGuides } }: Before,
  after: Pick<User, 'name' | 'type' | 'properties' | 'archived'>,
  before?: User,
): void {
  const had = before ? guidesOf(before) : [];
  const id = forEveryone(guides).find((one) => guidesOf(after).includes(one) && !had.includes(one));
  if (id !== undefined)
    throw new Refused(
      `Every agent already gets ${guides.find((one) => one.id === id)?.name ?? id} from glopper guide. Choose a guide for the agent's own work`,
    );
  if (!lacksGuide(after) || (before && lacksGuide(before))) return;
  if (before) throw new Refused(whyNotLast(before.name));
  const choices = guides.filter((one) => one.for_everyone !== true);
  throw new Refused(whyNotWithout(after.name, whyNoGuides, choices));
}
