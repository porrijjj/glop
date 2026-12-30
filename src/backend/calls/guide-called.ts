import type { Guide } from '#backend/files/guide.ts';
import { isWhole, ownId } from '#backend/rules/whole-ids.ts';
import { recordIn } from '#calls/shapes/record-link.ts';
import { choose } from './changes/choose.ts';
import { calledIn } from './meant.ts';

/** The whole ID of the guide with this ID, link or name, or else of the only one that is called this by whatever brings it. */
export function guideCalled(guides: readonly Guide[], called: string): string {
  const name = recordIn(called);
  if (isWhole(name)) return name;
  const own = guides.filter(({ id }) => ownId(id) === name).map(({ id }) => ({ id, name }));
  return (calledIn(guides, name) ?? calledIn(own, name) ?? choose(guides, name, 'a guide')).id;
}
