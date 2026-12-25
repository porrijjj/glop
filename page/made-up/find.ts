/** Answers `find` and `choices` from made-up records. */
import {
  arrange,
  filtersOf,
  fits,
  gathersOf,
  placesOf,
  propertyOf,
  type Asked,
  type Filters,
  type Found,
  type Line,
  type List,
} from './arrange.ts';
import type { Output, Question } from './server.ts';
import { choicesOf, valueOf, type Property, type Row, type World } from './world.ts';

const show = ({ group: { key: under } }: List, from: number, lines: readonly Line[]) =>
  lines.map((line, i) => ({ ...line, under, at: from + i }));

/** Some lines of each list, as `find` was asked for them, and how far what they follow has moved. */
function cut(all: readonly List[], { under, from, take, stretches }: Asked): Pick<Found, 'lines' | 'moved'> {
  if (stretches) return stretched(all, stretches);
  let left = 200;
  const lines = all.flatMap((list) => {
    if (under !== undefined && list.group.key !== under) return [];
    const of = (line: Line) => line.key === from || line.row.id === from;
    const start = typeof from === 'string' ? list.lines.findIndex(of) : (from ?? 0);
    const some = start < 0 ? [] : show(list, start, list.lines.slice(start, start + Math.min(take, left)));
    left -= some.length;
    return some;
  });
  return { lines, moved: {} };
}

function stretched(all: readonly List[], stretches: NonNullable<Asked['stretches']>) {
  const listOf = (under: string) => all.find(({ group: { key } }) => key === under);
  const moved: Record<string, number> = {};
  for (const { under, follow } of stretches) {
    const list = listOf(under);
    if (!list || !follow || under in moved) continue;
    const places = new Map(list.lines.map(({ key }, at) => [key, at]));
    moved[under] = movedBy(
      follow.lines.map((line) => places.get(line)),
      follow.at,
    );
  }
  const lines = stretches.flatMap(({ under, from, take }) => {
    const list = listOf(under);
    const start = Math.max(0, from + (moved[under] ?? 0));
    return list ? show(list, start, list.lines.slice(start, start + take)) : [];
  });
  return { lines, moved };
}

/** By how many lines most of these moved, which stood one after another from `at` on. */
function movedBy(now: readonly (number | undefined)[], at: number) {
  const votes = new Map<number, number>();
  for (const [i, place] of now.entries()) {
    if (place !== undefined) votes.set(place - at - i, (votes.get(place - at - i) ?? 0) + 1);
  }
  const most = Math.max(...votes.values());
  return [...votes].find(([, count]) => count === most)?.[0] ?? 0;
}

const byId = new WeakMap<readonly Row[], Map<string, Row>>();
function rowsOf({ rows }: World) {
  const known = byId.get(rows) ?? new Map(rows.map((row) => [row.id, row]));
  byId.set(rows, known);
  return known;
}

const choicesAmong = (values: Found['widest'] = {}) =>
  Object.fromEntries(
    Object.entries(values).flatMap(([id, one]) => (Array.isArray(one) ? [[id, one.map(String)]] : [])),
  );

/** Every record these rows name, by its ID. */
function namesOf(world: World, shown: readonly Row[], filters: Filters) {
  const { setup } = world;
  const named = setup.properties.filter((one) => one.kind === 'choice' && !one.choices).map(({ id }) => id);
  const ids = new Set([
    ...Object.values(filters).flat(),
    ...shown.flatMap((row) => [
      ...(row.works?.records ?? []),
      ...named.flatMap((id) => choicesOf(setup, row, id)),
      row.fork?.origin ?? '',
    ]),
  ]);
  const all = [...ids].flatMap((id) => rowsOf(world).get(id) ?? []);
  return Object.fromEntries(
    all.map(({ id, name, type, face, status }) => {
      return [
        id,
        { name, ...(type !== undefined && { type }), ...(face && { face }), ...(status !== undefined && { status }) },
      ];
    }),
  );
}

const typesOf = (rows: readonly Row[]) => [
  ...new Set(rows.flatMap(({ type }) => (type === undefined ? [] : String(type)))),
];

/** What takes the most room in a column, by its letters, and for a date the earliest. */
function widestIn(world: World, rows: readonly Row[], { id, kind, choices: own }: Property) {
  const names = new Map(own?.map((one) => [String(one.id), one.name]));
  const letters = (choice: string) => (names.get(choice) ?? rowsOf(world).get(choice)?.name ?? choice).length + 4;
  const room = (value: NonNullable<ReturnType<typeof valueOf>>) => {
    if (Array.isArray(value)) return value.reduce((sum, choice) => sum + letters(choice), 0);
    if (typeof value === 'string' && kind.startsWith('date')) return -Date.parse(value);
    if (typeof value === 'object') return value.name.length;
    return String(value).length;
  };
  let most: { value: ReturnType<typeof valueOf>; room: number } | undefined;
  for (const row of rows) {
    const value = valueOf(world.setup, row, id);
    if (value === undefined || value === '') continue;
    const takes = room(value);
    if (!most || takes > most.room) most = { value, room: takes };
  }
  return most?.value;
}

const WIDEST = ['cover', 'face'] as const;
const has = (world: World, rows: readonly Row[], { id }: Property) =>
  rows.some((row) => valueOf(world.setup, row, id) !== undefined);

/** All that is the same whichever lines somebody asks for. */
function said(world: World, asked: Asked) {
  const { of, rows, ...arranged } = arrange(world, asked);
  const shown = new Set(world.setup.types.flatMap(({ shows }) => shows));
  const columns = world.setup.properties.filter((one) => shown.has(one.id) && has(world, rows, one));
  const widest = () =>
    [...columns, ...world.setup.properties.filter(({ id }) => id === 'name')].flatMap((one) => {
      const value = widestIn(world, rows, one);
      return value === undefined ? [] : [[one.id, value] as const];
    });
  return {
    ...arranged,
    count: rows.length,
    of: of.length,
    types: of.length > 0 ? typesOf(of) : (gathersOf(world, asked.tab).types ?? []),
    columns: columns.map(({ id }) => id),
    ...(asked.view === 'table' && { widest: Object.fromEntries(widest()) }),
    picture: WIDEST.find((one) => rows.some((row) => row[one])) ?? (rows.length > 0 ? ('icon' as const) : null),
  };
}

/** Remembers how the last few questions came out, since the page asks for the same list piece by piece. */
export function finder(world: () => World) {
  let kept = new Map<string, ReturnType<typeof said>>();
  let from: World;
  const arranged = (asked: Asked) => {
    const now = world();
    if (from !== now) kept = new Map();
    from = now;
    const says = JSON.stringify({ ...asked, take: 0, from: 0, under: 0, stretches: 0, headings: 0 });
    const known = kept.get(says) ?? said(now, asked);
    if (kept.size > 5) kept.clear();
    kept.set(says, known);
    return known;
  };
  const find = (asked: Question<'find'>): Found => {
    const { lists: all, ...about } = arranged(asked);
    const { lines, moved } = cut(all, asked);
    const shown = [
      ...lines.flatMap((line) => ('row' in line ? line.row : [])),
      ...all.flatMap(({ group: { row } }) => row ?? []),
    ];
    return {
      ...about,
      groups: asked.headings ? all.map(({ group }) => group) : [],
      moved,
      lines,
      names: namesOf(from, shown, { ...about.uses.filters, ...choicesAmong(about.widest) }),
    };
  };
  return { find, choices: (asked: Question<'choices'>) => choices(world(), asked) };
}

function choices(world: World, asked: Question<'choices'>): Omit<Output<'choices'>, 'version'> {
  const { setup } = world;
  const tab = gathersOf(world, asked.tab);
  const rows = world.rows.filter(tab.has);
  const filters = filtersOf(tab, asked);
  const split = setup.properties.filter(({ kind }) => kind === 'choice');
  const differ = new Set(
    split
      .filter(({ id }) => new Set(rows.map((row) => choicesOf(setup, row, id).join('\n'))).size > 1)
      .map(({ id }) => id),
  );
  const all = split.map(({ id }) => id);
  const offered = (asked.properties ?? []).map((id) => [id, choicesIn(world, rows, filters, id)] as const);
  return {
    filters: all.filter((id) => id !== 'status-category' && (differ.has(id) || filters[id] !== undefined)),
    groups: all.filter((id) => differ.has(id)),
    sorts: setup.properties.filter((one) => one.id !== 'status-category' && has(world, rows, one)).map(({ id }) => id),
    choices: Object.fromEntries(offered),
    names: namesOf(world, [], Object.fromEntries(offered)),
  };
}

/** Those of a property that fit the filters on the others, in order. */
function choicesIn(world: World, rows: readonly Row[], filters: Filters, id: string) {
  const others = Object.fromEntries(Object.entries(filters).filter(([other]) => other !== id));
  const there = rows.filter(fits(world, others));
  const used = new Set(there.flatMap((row) => choicesOf(world.setup, row, id)));
  return [...placesOf(world, propertyOf(world, id), there).keys(), ''].filter((choice) => used.has(choice));
}
