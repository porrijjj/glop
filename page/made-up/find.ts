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
} from './arrange.ts';
import { cut } from './cut.ts';
import { log, namedIn, rowsIn, type LogLine } from './events.ts';
import type { Output, Question } from './server.ts';
import { choicesOf, valueOf, type Property, type Row, type World } from './world.ts';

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
export function namesOf(world: World, shown: readonly Row[], filters: Filters) {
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
  const { log: isMeant } = gathersOf(world, asked.tab);
  if (isMeant) return log(world, asked, isMeant);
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
    const { lines, moved } = cut<Line | LogLine>(all, asked);
    const shown = [
      ...lines.flatMap((line) => ('row' in line ? line.row : [])),
      ...all.flatMap(({ group: { row } }) => row ?? []),
    ];
    const named = lines.flatMap((line) => ('event' in line ? namedIn(line.event) : []));
    return {
      ...about,
      groups: asked.headings ? all.map(({ group }) => group) : [],
      moved,
      lines,
      names: namesOf(from, shown, {
        ...about.uses.filters,
        ...choicesAmong('widest' in about ? about.widest : {}),
        named,
      }),
    };
  };
  return { find, choices: (asked: Question<'choices'>) => choices(world(), asked) };
}

function choices(world: World, asked: Question<'choices'>): Omit<Output<'choices'>, 'version'> {
  const { setup } = world;
  const tab = gathersOf(world, asked.tab);
  const rows = rowsIn(world, tab);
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
    all: {}, // only the command says those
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
