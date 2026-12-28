import type { Asking } from '#backend/calls/does.ts';
import { namedBy } from '#backend/cache/sections.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { show } from '#calls/show.ts';

type Section = Given<(typeof show)['gives']>['sections'][number];

/** The lists of a record with something in them, or that name something the project doesn't have. */
export const sectionsOf = ({ all, items, me }: Asking, { id, type = '' }: StoredRecord): Section[] =>
  all.sections.flatMap((section) => {
    const { tab, from, types } = section;
    if (types?.includes(type) === false) return [];
    const count = all.section(id, section, me.id).items.length;
    const named = from === undefined ? [] : namedBy(all.columns.db, id, from);
    const lost = named.filter((one) => !items.named(one));
    if (count === 0 && lost.length === 0) return [];
    return Object.assign({ id: tab.id, name: tab.name, count }, lost.length > 0 && { lost });
  });
