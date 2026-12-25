/** The headings and the lines of a list, each with what stands in it. */
import type { Heading } from '#backend/cache/arrange.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Placed } from '#backend/calls/placed.ts';
import type { Given } from '#calls/call.ts';
import type { find } from '#calls/find.ts';
import { shownSmall } from './cover.ts';
import { eventOf } from './event.ts';
import type { Mentioned } from './names.ts';
import { rowOf } from './row.ts';

type Shown = Given<(typeof find)['gives']>;

const groupsOf = (now: Now, headings: readonly Heading[], mentioned: Mentioned): Shown['groups'] =>
  headings.map(({ key, value, item, depth, count, open, lines: { length } }) =>
    Object.assign(
      { key, depth, count, lines: length, open },
      value && { value },
      item !== undefined && { row: rowOf(now, item, mentioned) },
    ),
  );

const placeOf = ({ line: { depth, children, open }, key, under, at }: Placed) => ({
  key,
  under,
  at,
  depth,
  children,
  open,
});

/** Records under their headings. */
export function recordsIn(
  now: Now,
  headings: readonly Heading[],
  lines: readonly Placed[],
  mentioned: Mentioned,
): Pick<Shown, 'groups' | 'lines'> {
  now.items.fetch([...lines.map(({ line }) => line.item), ...headings.flatMap(({ item }) => item ?? [])]);
  return {
    groups: groupsOf(now, headings, mentioned),
    lines: lines.map((one) => Object.assign(placeOf(one), { row: rowOf(now, one.line.item, mentioned) })),
  };
}

/** The picture of each record that something happened to, and its area where several come together. */
function aboutOf(
  now: Now,
  records: readonly string[],
  mentioned: Mentioned,
  hasAreas: boolean,
): NonNullable<Shown['about']> {
  const found = now.items.numbers(records);
  now.items.fetch(found.values());
  return Object.fromEntries(
    Array.from(found, ([id, item]) => {
      const { cover } = now.items.record(item).row;
      const [area] = hasAreas ? (now.items.facts(item).get('area') ?? []) : [];
      return [
        id,
        {
          ...(cover && { cover: shownSmall(now, cover) }),
          ...(area !== undefined && { area: mentioned.add(String(area)) }),
        },
      ];
    }),
  );
}

interface AllAbout {
  /** The record that all of it is about, if it is one. */
  readonly owner: string | undefined;
  /** Whether it can be from several areas. */
  readonly hasAreas: boolean;
}

/** What happened, under the days it happened on. */
export function eventsIn(
  now: Now,
  headings: readonly Heading[],
  lines: readonly Placed[],
  mentioned: Mentioned,
  { owner, hasAreas }: AllAbout,
): Pick<Shown, 'groups' | 'lines' | 'about'> {
  const events = lines.map((one) => ({ one, event: eventOf(now, one.line.item, mentioned, owner) }));
  return {
    groups: groupsOf(now, headings, mentioned),
    lines: events.map(({ one, event }) => Object.assign(placeOf(one), { event })),
    about: aboutOf(
      now,
      events.map(({ event }) => event.record),
      mentioned,
      hasAreas,
    ),
  };
}
