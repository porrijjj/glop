/** What a view is handed: some records under their headings, as Glopper would answer. No view asks for anything more. */
import { find, type Found, type Listed, type Row } from '#page/for-pieces.ts';
import { names, recordOf, ROWS } from './records.ts';
import { propertyOf, TYPES } from './setup.ts';

/** The records of a tab, and how it starts. */
export interface Start {
  view: string;
  types: readonly string[];
  records: readonly string[];
  group?: string;
  /** Tasks stand under their epic. */
  nests?: boolean;
  columns?: readonly string[];
  /** The groups that are there without any records. */
  always?: readonly string[];
}
type Uses = Found['uses'];
/** What somebody has chosen in it. */
export interface Chosen {
  words: string;
  /** What records have to have, and what they must not. */
  picks: Pick<Uses, 'filters' | 'not'> | undefined;
  folds: readonly { key: string; open: boolean; all?: boolean | undefined }[];
  group: string | undefined;
  order: { by: string; down: boolean } | undefined;
}

export const PROJECT = find.takes.shape.project.parse('look-dev');
export const filtersOf = (filters: Readonly<Record<string, readonly string[]>>) =>
  find.takes.shape.filters.unwrap().parse(filters);
export const keyOf = (id: string) => find.takes.shape.under.unwrap().parse(id);

/** All values a record has of a property. */
function valuesOf({ name, status, type, properties }: Row, id: string): unknown[] {
  if (id === 'name') return [name];
  if (id === 'type') return [type];
  if (id === TYPES.find((one) => one.id === type)?.slots.status) return status === undefined ? [] : [status];
  const own: unknown = new Map(Object.entries(properties)).get(id);
  return own === undefined ? [] : [own].flat();
}

const compare = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : (typeof a === 'string' ? a : '').localeCompare(typeof b === 'string' ? b : '');

function sorted(rows: readonly Row[], by: string, down: boolean) {
  const { choices } = propertyOf(by) ?? {};
  const inOrder = (row: Row) => {
    const [first] = valuesOf(row, by);
    return choices ? choices.findIndex(({ id }) => id === first) : first;
  };
  return rows.toSorted((a, b) => compare(inOrder(a), inOrder(b)) * (down ? -1 : 1));
}

/** The last word about something counts, also when that was about what it is in. */
const openIn = (folds: Chosen['folds']) => (key: string) =>
  folds.findLast((fold) => fold.key === '' || fold.key === key || (fold.all === true && key.startsWith(`${fold.key}/`)))
    ?.open ?? true;

type IsOpen = ReturnType<typeof openIn>;
const epicOf = (row: Row) => valuesOf(row, 'tasks/epic')[0];

/** The records under a heading, each with those that stand under it. */
function linesOf(rows: readonly Row[], under: string, nests: boolean, isOpen: IsOpen) {
  const below = ({ id }: Row) => (nests ? rows.filter((row) => epicOf(row) === id) : []);
  const isBelow = (row: Row) => nests && rows.some(({ id }) => id === epicOf(row));
  const put = (row: Row, depth: number, above: string): object[] => {
    const key = `${above}/${row.id}`;
    const own = below(row);
    const open = isOpen(key);
    const line = { key, under, depth, children: own.length, open, row };
    return [line, ...(open ? own.flatMap((one) => put(one, depth + 1, key)) : [])];
  };
  return rows
    .filter((row) => !isBelow(row))
    .flatMap((row) => put(row, 0, under))
    .map((line, at) => Object.assign(line, { at }));
}

/** Every value that a record has, in the order of its choices, and those without one last. */
function groupsOf(rows: readonly Row[], group: string, always: readonly string[]) {
  if (group === 'none') return [{ key: 'all', value: undefined, own: rows }];
  const { choices } = propertyOf(group) ?? {};
  const all = choices ? choices.map(({ id }) => String(id)) : ROWS.map(({ id }) => String(id));
  const held = all.flatMap((choice) => {
    const own = rows.filter((row) => valuesOf(row, group).includes(choice) && String(row.id) !== choice);
    const isHere = own.length > 0 || always.includes(choice);
    return isHere ? [{ key: `${group}:${choice}`, value: { property: group, choice }, own }] : [];
  });
  const isHeading = (row: Row) => held.some(({ value }) => value.choice === row.id);
  const none = rows.filter((row) => valuesOf(row, group).length === 0 && !isHeading(row));
  return none.length > 0 ? [...held, { key: `${group}:`, value: { property: group, choice: '' }, own: none }] : held;
}

/** Of all values of a column the one that takes the most room, and the earliest date. */
const widestOf = (rows: readonly Row[], columns: readonly string[]) =>
  Object.fromEntries(
    ['name', ...columns].flatMap((id) => {
      const all = rows.map((row) => valuesOf(row, id)).filter(({ length }) => length > 0);
      const [longest] = all.toSorted((a, b) => JSON.stringify(b).length - JSON.stringify(a).length);
      const isList = id === 'status' || propertyOf(id)?.kind === 'choice';
      return longest ? [[id, isList ? longest : longest[0]]] : [];
    }),
  );

const hasOneOf = (row: Row, id: string, picked: readonly unknown[]) =>
  valuesOf(row, id).some((one) => picked.includes(one));

const matches = (row: Row, words: string, { filters, not }: NonNullable<Chosen['picks']>) =>
  words
    .toLowerCase()
    .split(' ')
    .every((word) => `${row.name} ${row.about ?? ''}`.toLowerCase().includes(word)) &&
  Object.entries(filters).every(([id, picked]) => hasOneOf(row, id, picked)) &&
  !Object.entries(not).some(([id, picked]) => hasOneOf(row, id, picked));

/** The answer to what somebody asked for in a tab. */
export function findIn(start: Start, { words, picks, folds, group: picked, order }: Chosen): Found {
  const { view, types, columns = [], nests = false, always = [], records } = start;
  const all = records.map(recordOf);
  const starts = { filters: {}, not: {}, group: start.group ?? 'none', sort: 'at', down: true };
  const uses = {
    ...(picks ?? { filters: {}, not: {} }),
    group: picked ?? starts.group,
    sort: order?.by ?? starts.sort,
    down: order?.down ?? starts.down,
  };
  const rows = sorted(
    all.filter((row) => matches(row, words, uses)),
    uses.sort,
    uses.down,
  );
  const isOpen = openIn(folds);
  const isRecord = uses.group === 'tasks/epic';
  const groups = groupsOf(rows, uses.group, always).map((one) => {
    const open = view === 'board' || isOpen(one.key);
    const lines = open ? linesOf(one.own, one.key, nests, isOpen) : [];
    const { value: { choice } = { choice: '' } } = one;
    const heading = isRecord && choice !== '' ? { row: recordOf(choice) } : {};
    return { lines, group: { depth: 0, count: one.own.length, lines: lines.length, open, ...heading }, one };
  });
  const found = find.gives.parse({
    version: '1',
    count: rows.length,
    of: all.length,
    types,
    uses,
    starts,
    nests: nests || isRecord,
    columns,
    widest: widestOf(rows, columns),
    picture: types.includes('asset') || types.includes('user') ? 'cover' : 'icon',
    moved: {},
    groups: groups.map(({ one: { key, value }, group }) => Object.assign(group, { key }, value && { value })),
    lines: groups.flatMap(({ lines }) => lines),
    names,
  });
  return { ...found, asked: { project: PROJECT, view, ...picks } };
}

/** Nothing here is remembered. They are always the same, as those of a tab are, or a list would count as left with each change. */
const LEFT: Pick<Listed, 'row' | 'heights'> = {
  row: { recall: () => {}, remember: () => {} },
  heights: { recall: () => {}, remember: () => {} },
};

export const listed = (found: Found, screens: Listed['screens'] = new Map()): Listed => ({
  found,
  error: null,
  asking: found.asked,
  isOld: false,
  isComing: false,
  screens,
  ...LEFT,
});

type Happened = { id: string; at: string } & Record<string, unknown>;

/** What happened, under its days. */
export function logOf(events: readonly Happened[]): Listed {
  const days = [...new Set(events.map(({ at }) => at.slice(0, 10)))];
  const uses = { filters: {}, not: {}, group: 'none', sort: 'when', down: true };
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
      return { key: day, value: { property: 'when', choice: day }, depth: 0, count, lines: count, open: true };
    }),
    lines: days.flatMap((day) =>
      events
        .filter(({ at }) => at.startsWith(day))
        .map((event, at) => ({ key: `${day}/${event.id}`, under: day, at, depth: 0, children: 0, open: true, event })),
    ),
    about: Object.fromEntries(
      ['lantern', 'boat', 'toy'].map((id) => [id, { cover: recordOf(id).cover, subtype: 'still' }]),
    ),
    names,
  });
  return listed({ ...found, asked: { project: PROJECT, view: 'timeline' } });
}
