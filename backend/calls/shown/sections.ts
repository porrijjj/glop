import type { Now } from '#backend/cache/project.ts';
import { namedBy } from '#backend/cache/sections.ts';
import { itemOf } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { show } from '#calls/show.ts';

type Section = Given<(typeof show)['gives']>['sections'][number];

/** The sections of a record with something in them, or that name something the project doesn't have. */
export const sectionsOf = ({ all, db }: Now, id: string): Section[] =>
  all.sections.flatMap((section) => {
    const { tab, from } = section;
    const count = all.section(id, section).items.length;
    const named = from === undefined ? [] : namedBy(all.columns, id, from);
    const lost = named.filter((one) => itemOf(db, one) === undefined);
    if (count === 0 && lost.length === 0) return [];
    return Object.assign({ id: tab.id, name: tab.name, count }, lost.length > 0 && { lost });
  });
