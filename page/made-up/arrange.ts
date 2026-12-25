/** Puts made-up records under their headings and each other, as the cache does. Slower, and for any world. */
import type { Output, Question } from './server.ts';
import { choicesOf, valueOf, type Gathers, type Property, type Row, type World } from './world.ts';

export type Found = Omit<Output<'find'>, 'version'>;
export type Asked = Omit<Question<'find'>, 'project'>;
export interface Line {
  key: string;
  row: Row;
  depth: number;
  children: number;
  open: boolean;
}
export interface List {
  group: Found['groups'][number];
  lines: Line[];
}

const EVERYTHING: Gathers = { has: () => true, sort: 'name', down: false };
/** Of `PAGE/TAB`, or of `RECORD/SECTION`. */
export function gathersOf({ tabs, sections }: World, tab = '') {
  const [record = '', section = ''] = tab.split('/');
  return tabs[tab] ?? sections[section]?.(record) ?? EVERYTHING;
}
export const propertyOf = ({ setup }: World, id: string) => setup.properties.find((one) => one.id === id);

const LETTERS = new Intl.Collator('en', { numeric: true });
const compare = (a: string | number, b: string | number) =>
  typeof a === 'string' && typeof b === 'string' ? LETTERS.compare(a, b) : Number(a) - Number(b);

/** Where the choices of a property stand. One that is a record or a name goes by that. */
export function placesOf(world: World, property: Property | undefined, rows: readonly Row[]) {
  const all = property?.choices?.map(({ id }) => String(id));
  if (!property || all) return new Map(all?.map((id, at) => [id, at]));
  const ids = new Set(rows.flatMap((row) => choicesOf(world.setup, row, property.id)).filter(Boolean));
  const names = new Map(world.rows.filter(({ id }) => ids.has(id)).map(({ id, name }) => [id, name]));
  const inOrder = [...ids].toSorted((a, b) => compare(names.get(a) ?? a, names.get(b) ?? b));
  return new Map(inOrder.map((id, at) => [id, at]));
}

function sorted(world: World, rows: readonly Row[], by: string, down: boolean) {
  const places = placesOf(world, propertyOf(world, by), rows);
  const keyOf = (row: Row) => {
    const value = valueOf(world.setup, row, by);
    if (Array.isArray(value)) return places.get(value[0] ?? '') ?? null;
    return (typeof value === 'object' ? value.name : value) ?? null;
  };
  return rows
    .map((row) => ({ row, key: keyOf(row) }))
    .toSorted((a, b) => {
      if (a.key === null || b.key === null) return Number(a.key === null) - Number(b.key === null);
      return compare(a.key, b.key) * (down ? -1 : 1) || compare(a.row.name, b.row.name);
    })
    .map(({ row }) => row);
}

/** Each record under its nearest parent that is also there. */
function nested(world: World, rows: readonly Row[]) {
  const here = new Set(rows.map(({ id }) => id));
  const kids = new Map<string, Row[]>();
  const tops: Row[] = [];
  for (const row of rows) {
    let up = world.above(row.id);
    while (up.length > 0 && !up.some((id) => here.has(id))) up = up.flatMap((id) => world.above(id));
    const parents = up.filter((id) => here.has(id));
    if (parents.length === 0) tops.push(row);
    for (const id of parents) {
      const own = kids.get(id) ?? [];
      own.push(row);
      kids.set(id, own);
    }
  }
  return { tops, kids };
}

export type Filters = Record<string, string[]>;
export const filtersOf = (tab: Gathers, asked: Pick<Asked, 'filters'>): Filters =>
  asked.filters
    ? Object.fromEntries(Object.entries(asked.filters).map(([id, all]) => [id, all.map(String)]))
    : (tab.filters ?? {});

export const fits = (world: World, filters: Filters) => (row: Row) =>
  Object.entries(filters).every(
    ([id, all]) => all.length === 0 || choicesOf(world.setup, row, id).some((choice) => all.includes(choice)),
  );

export function saidIn(words = '') {
  const wanted = words.toLowerCase().split(/\s+/u).filter(Boolean);
  return ({ name, about = '' }: Row) => wanted.every((word) => `${name} ${about}`.toLowerCase().includes(word));
}

/** Whether what is at this place is open: the last thing said about it, or about all around it. */
function openAt(folds: Asked['folds'], path: string) {
  const last = folds?.findLast(({ key, all }) => key === path || (all === true && path.startsWith(key)));
  return last?.open ?? true;
}

/** The headings with all their lines, before anyone asks for some of them. */
export function arrange(world: World, asked: Asked) {
  const tab = gathersOf(world, asked.tab);
  const filters = filtersOf(tab, asked);
  const of = world.rows.filter(tab.has);
  const rows = of.filter(fits(world, filters)).filter(saidIn(asked.words));
  const starts = { filters: tab.filters ?? {}, group: tab.group ?? 'none', sort: tab.sort, down: tab.down };
  const group = asked.group ?? (asked.view === 'board' && starts.group === 'none' ? 'status' : starts.group);
  const uses = { filters: { ...filters }, group, sort: asked.sort ?? tab.sort, down: asked.down ?? tab.down };
  const inOrder = sorted(world, rows, uses.sort, uses.down);
  const nests = tab.nests === true && asked.view !== 'grid' && asked.view !== 'board';

  const linesOf = (under: string, all: readonly Row[]) => {
    const { tops, kids } = nests ? nested(world, all) : { tops: all, kids: new Map<string, Row[]>() };
    const lines: Line[] = [];
    const put = (some: readonly Row[], path: string, depth: number) => {
      for (const row of some) {
        const key = `${path}/${row.id}`;
        const own = kids.get(row.id) ?? [];
        const open = own.length > 0 && openAt(asked.folds, key);
        lines.push({ key, row, depth, children: own.length, open });
        if (open) put(own, key, depth + 1);
      }
    };
    put(tops, under, 0);
    return lines;
  };
  return { of, rows, starts, uses, nests, lists: lists({ world, asked, group, rows: inOrder, linesOf }) };
}

interface Split {
  world: World;
  asked: Asked;
  group: string;
  rows: readonly Row[];
  linesOf: (under: string, rows: readonly Row[]) => Line[];
}

function lists({ world, asked, group, rows, linesOf }: Split): List[] {
  if (group === 'none') {
    const lines = linesOf('all', rows);
    return [{ group: { key: 'all', depth: 0, count: rows.length, lines: lines.length, open: true }, lines }];
  }
  const byId = new Map(world.rows.map((row) => [row.id, row]));
  const parts = new Map<string, { rows: Row[]; itself: boolean }>(
    [...placesOf(world, propertyOf(world, group), rows).keys(), ''].map((id) => [id, { rows: [], itself: false }]),
  );
  for (const row of rows) {
    for (const choice of choicesOf(world.setup, row, group)) {
      const part = parts.get(choice);
      if (choice === row.id && part) part.itself = true;
      else part?.rows.push(row);
    }
  }
  return [...parts]
    .filter(([, part]) => part.rows.length > 0 || part.itself)
    .map(([choice, part]) => {
      const key = `/${group}:${choice}`;
      const open = openAt(asked.folds, key);
      const lines = open ? linesOf(key, part.rows) : [];
      const row = byId.get(choice);
      const own = { key, value: { property: group, choice }, depth: 0, count: part.rows.length, lines: lines.length };
      return { group: { ...own, open, ...(row && { row }) }, lines };
    });
}
