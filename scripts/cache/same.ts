/** Takes in the made-up projects of the answer sheet and asks the cache what the old version answered about every record. */
import { join } from 'node:path';
import { Database } from '#backend/cache/database.ts';
import { takeIn } from '#backend/cache/take-in.ts';
import { finding } from '#backend/extensions/file-types.ts';
import { folderFor } from '#backend/files/lock.ts';
import { own as ownOnes } from '#scripts/own.ts';
import { type Answers, answersOf, installedOf, open } from './open.ts';

interface Stage {
  readonly status?: string;
  readonly planned: number;
  readonly finished: number;
}

/** Comments have other IDs now. */
const withoutIds = (problems: readonly string[]) => problems.map((one) => one.replaceAll(/omment \w+/gu, 'omment'));

const line = (id: string, { status, planned, finished }: Stage) => `${id}: ${status ?? '-'} ${finished}/${planned}`;

/** An asset type has its extension in front, and so has whatever two extensions call the same while it is not. */
const own = (id: string) => id.replace(/^(?:cakes|pies|bakes)\//u, '');

interface Row {
  readonly problems?: readonly string[];
  readonly stages?: readonly (Stage & { readonly id: string; readonly workflow?: string })[];
}

/** What only the cache needs to know, and when something changed, which the old version took from the files. */
const MORE = new Set(['at', 'created', 'mentions', 'origin', 'works', 'step-assignee']);

/** What the cache says. */
function after(db: Database) {
  const items = db.all<[number, string, string | null, string, string, string]>(
    'select n, id, type, name, row, worked from items',
  );
  return Object.fromEntries(
    items.map(([item, id, type, name, text, worked]) => {
      const facts: Record<string, (string | number)[]> = {};
      for (const [property, value] of db.all<[string, string | number]>(
        'select property, value from facts where n = ? order by place',
        item,
      ))
        (facts[own(property)] ??= []).push(typeof value === 'string' ? own(value) : value);
      const { problems = [], stages = [] } = JSON.parse(text) as Row;
      const { refused } = JSON.parse(worked) as { readonly refused: readonly string[] };
      return [
        id,
        {
          facts: Object.fromEntries(Object.entries(facts).filter(([property]) => !MORE.has(property))),
          problems: withoutIds([...refused, ...problems]),
          stages: stages.map(({ workflow, ...stage }) =>
            line(own(stage.id), { ...stage, ...(workflow !== undefined && { status: workflow }) }),
          ),
          ...(type !== null && { type, name }),
        },
      ];
    }),
  );
}

/** One line for each event that the old version knew, with the same one in the cache. */
const eventsOf = (events: Answers['events'], db: Database) =>
  events.map(([record, was]) => {
    const mine = db
      .all<[string, string, string | null]>(
        "select name, sort, row->>'$.text' from items where kind = 'activity' and record = ?",
        record,
      )
      .map(([says, at, text]) => [Math.floor(Date.parse(at) / 1000), says, text ?? ''].join(' '));
    return { was, now: mine.find((one) => one === was) ?? `none of ${mine.join(', ')}` };
  });

/** Steps count for whoever works on them, which the old version left out. What it said of anyone without one is the same. */
function withoutSteps<Of extends { facts: object }>(records: Readonly<Record<string, Of>>, db: Database) {
  const some = db.all<[string]>("select distinct value from facts where property = 'step-assignee'").flat();
  const changed = some.map((id) => {
    const facts = { ...records[id]?.facts, 'user-status': 'with steps', 'open-work': 'with steps' };
    return [id, { ...records[id], facts }] as const;
  });
  return { ...records, ...Object.fromEntries(changed) };
}

/** What both versions say of a project. Each project has a test file of its own, so both run at the same time. */
export function bothOf(name: string) {
  const root = open(name);
  const installed = { ...finding(root, ownOnes)(), extensions: installedOf(name) };
  const db = new Database(join(folderFor(root), 'cache.db')); // where whoever asks about the project finds it
  const version = takeIn(db, root, installed);
  const answers = answersOf(name);
  const events = eventsOf(answers.events, db);
  const old = { records: withoutSteps(answers.records, db), events: events.map(({ was }) => was), version };
  const again = takeIn(db, root, installed); // nothing changed
  const now = { records: withoutSteps(after(db), db), events: events.map((event) => event.now), version: again };
  db.close();
  return { old, now };
}
