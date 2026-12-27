/** What a view is handed: some records under their headings, as Glopper would answer. No view asks for anything more. */
import { find, type Found, type Listed } from '#page/for-pieces.ts';
import { names, recordOf } from './records.ts';

interface Under {
  /** The value they have in common, or the ID of the record they belong to. */
  choice?: string;
  /** The records there. One with a dash before it stands under the one above it. */
  records: readonly string[];
  /** That choice is a record itself. */
  isRecord?: boolean;
  open?: boolean;
}
interface Asked {
  view: string;
  types: readonly string[];
  group?: string;
  columns?: readonly string[];
  /** How many there are without the filters. */
  of?: number;
  filters?: Record<string, readonly string[]>;
}

const listed = (found: Omit<Found, 'asked' | 'moved'>, view: string): Listed => ({
  found: { ...found, moved: {}, asked: { project: PROJECT, view } },
  error: null,
  screens: new Map(),
  row: { recall: () => {}, remember: () => {}, forget: () => {} },
});
export const PROJECT = find.takes.shape.project.parse('look-dev');

/** Of all values of a column the one that takes the most room, and the earliest date. */
function widestOf(records: readonly string[], columns: readonly string[]) {
  const all = records.map((id) => recordOf(id.replace(/^-/u, '')));
  const longest = (id: string) =>
    all
      .flatMap(({ name, status, properties }): unknown[] => {
        if (id === 'name') return [name];
        const own = id === 'status' ? status && [status] : new Map(Object.entries(properties)).get(id);
        return own === undefined ? [] : [own];
      })
      .toSorted((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)
      .slice(0, 1);
  return Object.fromEntries(['name', ...columns].flatMap((id) => longest(id).map((value) => [id, value])));
}

export function listOf(
  { view, types, group = 'none', columns = [], of, filters = {} }: Asked,
  under: readonly Under[],
): Listed {
  const all = under.flatMap(({ records }) => records);
  const uses = { filters, group, sort: 'at', down: true };
  const found = find.gives.parse({
    version: '1',
    count: all.length,
    of: of ?? all.length,
    types,
    uses,
    starts: { ...uses, filters: {} },
    nests: all.some((id) => id.startsWith('-')) || under.some(({ isRecord = false }) => isRecord),
    columns,
    widest: widestOf(all, columns),
    picture: types.includes('asset') || types.includes('user') ? 'cover' : 'icon',
    moved: {},
    groups: under.map(({ choice, records, isRecord = false, open = true }) => ({
      key: choice ?? 'all',
      ...(choice !== undefined && { value: { property: group, choice } }),
      depth: 0,
      count: records.length,
      lines: open ? records.length : 0,
      open,
      ...(isRecord && { row: recordOf(choice ?? '') }),
    })),
    lines: under.flatMap(({ choice = 'all', records, open = true, isRecord = false }) =>
      (open ? records : []).map((id, at) => ({
        key: `${choice}/${id}`,
        under: choice,
        at,
        depth: Number(id.startsWith('-')) + Number(isRecord),
        children: records[at + 1]?.startsWith('-') === true && !id.startsWith('-') ? 1 : 0,
        open: true,
        row: recordOf(id.replace(/^-/u, '')),
      })),
    ),
    names,
  });
  return listed(found, view);
}

type Happened = { id: string; at: string } & Record<string, unknown>;

/** What happened, under its days. */
export function logOf(events: readonly Happened[]): Listed {
  const days = [...new Set(events.map(({ at }) => at.slice(0, 10)))];
  const uses = { filters: {}, group: 'none', sort: 'at', down: true };
  const found = find.gives.parse({
    version: '1',
    count: events.length,
    of: events.length,
    types: ['event'],
    uses,
    starts: uses,
    nests: false,
    columns: [],
    picture: null,
    moved: {},
    groups: days.map((day) => {
      const count = events.filter(({ at }) => at.startsWith(day)).length;
      return { key: day, value: { property: 'at', choice: day }, depth: 0, count, lines: count, open: true };
    }),
    lines: days.flatMap((day) =>
      events
        .filter(({ at }) => at.startsWith(day))
        .map((event, at) => ({ key: `${day}/${event.id}`, under: day, at, depth: 0, children: 0, open: true, event })),
    ),
    about: Object.fromEntries(
      ['lantern', 'boat', 'glowcap'].map((id) => [id, { cover: recordOf(id).cover, assetType: 'still' }]),
    ),
    names,
  });
  return listed(found, 'timeline');
}
