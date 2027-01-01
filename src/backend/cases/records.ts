/** What the rules say about work that somebody moves by hand, and about records together. */
import { calculate, openFor, type Row } from '#backend/rules/calculated.ts';
import { commentProblems, questionsIn, threadsOf } from '#backend/rules/comments.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { definitions, nestsUnder, saysFor } from '#backend/rules/definitions.ts';
import { type Named, nest, type Parents } from '#backend/rules/nesting.ts';
import { valueProblems } from '#backend/rules/properties.ts';
import { byHandProblems } from '#backend/rules/by-hand.ts';

type Properties = Parameters<typeof valueProblems>[1]['properties'];
type Known = Parameters<typeof nest>[0] extends ReadonlyMap<string, infer Of> ? Of : never;
type Comment = Parameters<typeof commentProblems>[0][number];

type ByHandCase = Parameters<typeof byHandProblems>[0] & {
  properties: Properties;
  work: Parameters<typeof byHandProblems>[1];
};
export const byHand = ({ statuses, properties, work: one }: ByHandCase) => [
  ...byHandProblems({ statuses }, one),
  ...valueProblems(one.properties ?? {}, { type: one.type, properties, isHere: () => true }),
];

/** The one that an extension adds to nest work. */
const WEEK = {
  id: 'chores/week',
  kind: 'record',
  of: ['chores/week'],
  nests: true,
  types: { work: 'saved', 'chores/week': 'itself' },
} as const;

/** What a record names in the properties that nest it, as far as one of its type has them. */
const namedIn = (type: string | null, said: Record<string, string | string[]>): Named =>
  Object.fromEntries(
    [WEEK, ...definitions.properties].flatMap((one) => {
      const [of, named] = [nestsUnder(one), said[one.id]];
      const from = saysFor(one.types, type ?? '');
      if (of === undefined || named === undefined || from === undefined || from === 'itself') return [];
      return [[one.id, { of, all: [named].flat() }]];
    }),
  );

/** What each record comes under. `known` has the type and name of every one, without a type while its file can't be read. */
export function under(one: {
  known: Record<string, [string | null, string]>;
  files: Record<string, Record<string, string | string[]>>;
}) {
  const known = Object.entries(one.known).map(([id, [type, name]]): [string, Known] => [
    id,
    type === null ? { name } : { type, name },
  ]);
  const files = Object.entries(one.files).map(([id, said]) => [id, namedIn(one.known[id]?.[0] ?? null, said)] as const);
  const found = nest(new Map(known), new Map(files));
  return { under: Object.fromEntries(found.under), refused: Object.fromEntries(found.refused) };
}

export function calculated(one: { rows: Record<string, Omit<Row, 'id'>>; under: Record<string, Parents> }) {
  const rows = new Map(Object.entries(one.rows).map(([id, row]) => [id, { id, ...row }]));
  const above = new Map(Object.entries(one.under));
  const open = Array.from(rows, ([link, row]) => openFor(row, above.get(link)?.['assignee'] ?? [])).flat();
  const isWorking = (user: string) => open.some(([whose, category]) => whose === user && category === 'in-progress');
  return Object.fromEntries(calculate(rows, above, rows.keys(), isWorking));
}

export function comments(all: readonly Comment[]) {
  const threads = threadsOf(all).map(({ comment, resolved, replies }) => ({
    id: comment.id,
    resolved,
    replies: idsOf(replies),
  }));
  return { threads, problems: commentProblems(all) };
}

export const questions = ({ team, comments: all }: { team: readonly string[]; comments: readonly Comment[] }) =>
  Object.fromEntries(questionsIn(all, new Set(team)));
