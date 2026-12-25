/** What happened in the made-up project: every fourth is handed in, commented, reviewed or given to somebody. */
import { filtersOf, fits, gathersOf, saidIn, type Asked } from './arrange.ts';
import type { Whole } from './cut.ts';
import type { Gathers, Happened, Row, World } from './world.ts';

const MODELER = { user: 'modeler', info: { app: 'Workbench', ai: 'Sculptor 4' } };
const IRIS = { user: 'iris', info: {} };
const FINDING = 'Still a quarter wider than the drawing.\n\n- Narrow it at the top\n- Keep the hook';
const NOTHING = { facts: [], sources: [], tools: [] };
const picture = { path: 'evidence/outline.png', name: 'outline.png', type: 'image', preview: null, info: NOTHING };
const notes = { path: 'evidence/notes.xyz', name: 'notes.xyz', type: null, preview: null, bytes: 3200, info: NOTHING };

const TURNS: readonly Omit<Happened, 'id' | 'at' | 'record'>[] = [
  { says: 'Handle, Refinement: in review', workflow: 'in review', who: MODELER },
  { says: 'Comment', status: 'in-progress', who: IRIS, text: 'Grip looks bare. Add a leather wrap around the center.' },
  {
    says: 'Glass, Refinement: needs changes',
    workflow: 'needs changes',
    who: { user: 'theo', info: {}, note: 'Sent by Workbench' },
    text: FINDING,
    files: [picture, notes],
    results: [
      {
        validation: 'outline',
        name: 'Outline',
        outcome: 'fail',
        finding: 'Too wide.',
        where: 'Front',
        evidence: [picture],
      },
      { validation: 'mesh', name: 'Mesh budget', outcome: 'pass', finding: '1,280 triangles.', evidence: [] },
    ],
  },
  { says: 'Assigned to Level builder', whom: 'level-builder', who: IRIS },
];

/** One for each of these records, each ten minutes earlier than the one before. */
export const eventsOf = (rows: readonly Row[], newest: number): Happened[] =>
  rows.map(({ id: record }, i) => {
    const at = new Date(newest - i * 600_000).toISOString();
    return Object.assign({ id: `${record}/${i}`, at, record, says: '' }, TURNS[i % TURNS.length]);
  });

/** Everybody and everything an event names. */
export const namedIn = ({ record, whom, who }: Happened) =>
  [record, whom, who && 'user' in who ? who.user : undefined].filter((id) => id !== undefined);

const known = new WeakMap<World, Row[]>();
/** Events as records, so they can be searched and filtered like those. */
function likeRows(world: World) {
  const before = known.get(world);
  if (before) return before;
  const names = new Map(world.rows.map(({ id, name }) => [id, name]));
  const rows = world.events.map(({ id, at, record, says, text = '', who }): Row => {
    const { app, ai } = who?.info ?? {};
    const by = who && 'user' in who ? { by: [who.user] } : {};
    const properties = { at, ...by, ...(app !== undefined && { app: [app] }), ...(ai !== undefined && { ai: [ai] }) };
    return { id, name: names.get(record) ?? record, type: 'event', about: `${says} ${text}`, properties };
  });
  known.set(world, rows);
  return rows;
}

/** What a tab gathers. */
export const rowsIn = (world: World, { log: isLog, has }: Gathers) =>
  isLog === true ? likeRows(world) : world.rows.filter(has);

const DAYS = new Intl.DateTimeFormat('sv'); // such as 2026-03-12

/** What happened, under a heading for each day. */
export function log(world: World, asked: Asked) {
  const { sort, down, filters: first = {} } = gathersOf(world, asked.tab);
  const filters = filtersOf({ has: () => true, sort, down, filters: first }, asked);
  const [fitting, said] = [fits(world, filters), saidIn(asked.words)];
  const rows = likeRows(world);
  const days = new Map<string, { key: string; event: Happened }[]>();
  let count = 0;
  for (const [i, event] of world.events.entries()) {
    const row = rows[i];
    if (!row || !fitting(row) || !said(row)) continue;
    count += 1;
    const day = DAYS.format(new Date(event.at));
    const own = days.get(day) ?? [];
    own.push({ key: `at:${day}/${event.id}`, event });
    days.set(day, own);
  }
  const lists = [...days].map(([choice, own]): Whole<LogLine> => {
    const group = { key: `at:${choice}`, value: { property: 'at', choice }, depth: 0, open: true };
    const lines = own.map((line) => Object.assign(line, { depth: 0, children: 0, open: true }));
    return { group: { ...group, count: own.length, lines: own.length }, lines };
  });
  const starts = { filters: first, group: 'none', sort, down };
  const about = { count, of: rows.length, types: ['event'], columns: [], picture: null, nests: false };
  return { ...about, starts, uses: { ...starts, filters }, lists };
}

export interface LogLine {
  key: string;
  event: Happened;
  depth: number;
  children: number;
  open: boolean;
}
