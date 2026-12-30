import type { Guide } from '#backend/files/guide.ts';
import { isWhole, ownId } from '#backend/rules/whole-ids.ts';
import { recordIn } from '#calls/shapes/record-link.ts';
import { choose } from './changes/choose.ts';
import { calledIn } from './meant.ts';
import { Refused } from './refusal.ts';

/**
 * The whole ID of the guide with this ID, link or name, or else of the only one that is called this by whatever brings it.
 * `why` nobody can tell which ones the project has.
 */
export function guideCalled(guides: readonly Guide[], called: string, why: string | undefined): string {
  const name = recordIn(called);
  if (isWhole(name)) return name;
  const own = guides.filter(({ id }) => ownId(id) === name).map(({ id }) => ({ id, name }));
  const found = calledIn(guides, name) ?? calledIn(own, name);
  if (!found && why !== undefined) throw new Refused(`Cannot read guide ${name}. ${why}`);
  return (found ?? choose(guides, name, 'a guide')).id;
}
