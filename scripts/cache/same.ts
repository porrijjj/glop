/** Takes in the made-up projects of the answer sheet and asks the cache what the old version answered about every record. */
import { join } from 'node:path';
import { readAnswers } from '#backend/answers/old-files.ts';
import { Database } from '#backend/cache/database.ts';
import { takeIn } from '#backend/cache/take-in.ts';
import { finding } from '#backend/extensions/file-types.ts';
import { folderFor } from '#backend/files/lock.ts';
import { assetId, taskId, userId } from '#scripts/convert/names.ts';
import { installedOf } from '#scripts/convert/sample.ts';
import { own as ownOnes } from '#scripts/own.ts';
import { open } from './open.ts';

type Value = string | number | { readonly name: string };
interface Stage {
  readonly status?: string;
  readonly planned: number;
  readonly finished: number;
  readonly started?: boolean;
}
interface Answer {
  readonly record: string;
  readonly type?: string;
  readonly name: string;
  readonly status: string | null;
  readonly properties: Readonly<Record<string, Value | readonly Value[]>>;
  readonly problems?: readonly string[];
  readonly stages?: Readonly<Record<string, Stage>>;
  readonly activity?: readonly OldEvent[];
}
interface OldEvent {
  readonly at: string;
  readonly kind: string;
  readonly name: string;
  readonly about?: string;
  readonly by?: string;
}

const SHEET = join(import.meta.dirname, '../../src/backend/answers/sheet/records');
const COUNTS = new Set(['comments', 'open-work']);

/** What a record is called now. */
function idNow(link: string): string {
  const [list = '', id = ''] = link.split('/');
  if (list === 'tasks') return taskId(id);
  if (list === 'team') return userId(id);
  return list.endsWith('.assets') ? assetId(`${list.slice(0, -'.assets'.length)}.${id}`) : link;
}

/** Comments have other IDs now. */
const withoutIds = (problems: readonly string[]) => problems.map((one) => one.replaceAll(/omment \w+/gu, 'omment'));

const line = (id: string, { status, planned, finished }: Stage) => `${id}: ${status ?? '-'} ${finished}/${planned}`;

function answersOf(name: string): Answer[] {
  const lines = readAnswers(join(SHEET, `${name}.jsonl`))
    .trim()
    .split('\n');
  return lines.map((one) => JSON.parse(one) as Answer).filter((one) => 'record' in one);
}

/** An asset between two steps was to do again, also when some of its stages had files. */
const between = (status: string | null, stages: Answer['stages'] = {}) =>
  status === 'to do' && Object.values(stages).some(({ started }) => started === true)
    ? { status: 'in progress', 'status-category': 'in-progress' }
    : { ...(status !== null && { status }) };

/** Working or Free was a status like that of a task. */
const calledNow = (id: string, type: string | undefined) => {
  if (id === 'status' && type === 'user') return 'user-status';
  return id === 'stages' ? 'stage' : id;
};

/** What the old version answered, in the words of today. */
function before(answers: readonly Answer[]) {
  const team = new Set(answers.filter(({ type }) => type === 'user').map(({ record }) => record.slice('team/'.length)));
  const user = (id: Value) => (typeof id === 'string' && team.has(id) ? userId(id) : id);
  const now: Readonly<Record<string, (value: Value) => Value>> = {
    epic: (id) => (typeof id === 'string' ? taskId(id) : id),
    assignee: user,
    manager: user,
    'requested-by': user,
    'pull-request': (link) => (typeof link === 'object' ? link.name : link),
  };
  return Object.fromEntries(
    answers.map(({ record, type, status, properties, problems = [], stages = {}, ...one }) => {
      const facts = Object.entries({ ...properties, ...between(status, stages) }).flatMap(([id, value]) => {
        const values = [value].flat<(Value | readonly Value[])[]>().map((own) => now[id]?.(own) ?? own);
        const isNothing = values.length === 0 || (COUNTS.has(id) && values[0] === 0);
        return isNothing ? [] : [[calledNow(id, type), values] as const];
      });
      return [
        idNow(record),
        {
          facts: Object.fromEntries(facts),
          problems: withoutIds(problems),
          stages: Object.entries(stages).map(([id, stage]) => line(id, stage)),
          // One nobody can read had no name of its own
          ...(type !== undefined && { type, name: one.name }),
        },
      ];
    }),
  );
}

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

/** Those that somebody did. The old version also told what it only noticed, which is worked out now. */
const DONE = new Set(['comment', 'review']);

/** One line for each event that the old version knew, with the same one in the cache. */
function* eventsOf(answers: readonly Answer[], db: Database): Generator<{ was: string; now: string }> {
  for (const { record, activity = [] } of answers) {
    const mine = db
      .all<[string, string, string | null]>(
        "select name, sort, row->>'$.text' from items where kind = 'activity' and record = ?",
        idNow(record),
      )
      .map(([says, at, text]) => [Math.floor(Date.parse(at) / 1000), says, text ?? ''].join(' '));
    for (const { at, kind, name, about = '' } of activity) {
      const was = [Date.parse(at) / 1000, name, about].join(' ');
      if (DONE.has(kind) || name === 'Canceled' || name.endsWith(': file updated'))
        yield { was, now: mine.find((one) => one === was) ?? `none of ${mine.join(', ')}` };
    }
  }
}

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
  const events = [...eventsOf(answers, db)];
  const old = { records: withoutSteps(before(answers), db), events: events.map(({ was }) => was), version };
  const again = takeIn(db, root, installed); // nothing changed
  const now = { records: withoutSteps(after(db), db), events: events.map((event) => event.now), version: again };
  db.close();
  return { old, now };
}
