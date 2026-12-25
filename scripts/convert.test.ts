/** Converts the made-up projects of the answer sheet and asks the new files what the old version answered. */
import { existsSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { commentsOf, taskNow } from '#backend/files/history.ts';
import { look, onDisk, outline } from '#backend/files/look.ts';
import { readAsset, readShared, readTask } from '#backend/files/read.ts';
import type { Problem } from '#backend/files/problems.ts';
import { newProject, remove } from '#backend/files/sample.ts';
import { convertProject } from './convert.ts';
import { assetId, eventId, taskId, userId } from './convert/names.ts';

type Input = Readonly<Record<string, { readonly text: string; readonly at?: number }>>;
interface Answer {
  readonly record: string;
  readonly type: string;
  readonly name: string;
  readonly status: string;
  readonly properties: { readonly assignee?: string; readonly epic?: readonly string[] };
  readonly comments: Readonly<Record<string, boolean>>;
}

const SHEET = join(import.meta.dirname, '../backend/answers/sheet/records');
const HOME = 'project/';
const TOO_BIG =
  '{ "format": 5, "type": "task", "name": "Big", "status": "next", "requested_by": "ann", "properties": { "size": 1e999 } }';

let root = '';
afterAll(() => {
  remove(root);
});

function open(name: string): string {
  remove(root);
  root = newProject();
  const input = JSON.parse(readFileSync(join(SHEET, `${name}.project.json`), 'utf8')) as Input;
  for (const [place, { text, at }] of Object.entries(input).filter(([one]) => one.startsWith(HOME))) {
    const file = join(root, place.slice(HOME.length));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    if (at !== undefined) utimesSync(file, at, at);
  }
  return root;
}

/** One record, as short as both sides can say it. */
interface Said {
  readonly name: string;
  readonly epics: readonly string[];
  /** Each thread by its first comment, and whether it is resolved. */
  readonly threads: Readonly<Record<string, boolean>>;
  readonly status?: string;
  readonly assignee?: string | undefined;
}

/** What the old version answered, with the IDs of today. */
function before(name: string): Map<string, Said> {
  const lines = readFileSync(join(SHEET, `${name}.jsonl`), 'utf8')
    .trim()
    .split('\n');
  const answers = lines.map((line) => JSON.parse(line) as Answer);
  return new Map(
    answers
      .filter((one) => ['task', 'epic', 'asset'].includes(one.type))
      .map(({ record, type, name: called, status, properties: { assignee, epic = [] }, comments }) => {
        const old = record.replace('.assets/', '.').replace(/^tasks\//u, '');
        const said = {
          name: called,
          epics: epic.map(taskId),
          threads: Object.fromEntries(
            Object.entries(comments).map(([one, resolved]) => [eventId(old, 'comment', one), resolved]),
          ),
        };
        if (type === 'asset') return [assetId(old), said];
        return [taskId(old), { ...said, status, assignee: assignee === undefined ? assignee : userId(assignee) }];
      }),
  );
}

function threadsOf(saved: Parameters<typeof commentsOf>[0]): Said['threads'] {
  const all = commentsOf(saved);
  const last = (id: string) => all.findLast((one) => one.answers === id && one.resolved !== undefined);
  const firsts = all.filter((one) => one.answers === undefined);
  return Object.fromEntries(firsts.map(({ id }) => [id, last(id)?.resolved ?? false]));
}

/** What the new files say, and everything that is wrong with them. */
function after(): { said: Map<string, Said>; problems: readonly Problem[] } {
  const files = onDisk(root);
  const { tasks, assets, problems } = outline(files);
  const { value: shared, problems: others } = readShared(files);
  const statuses = new Set(shared.statuses?.statuses.map((one) => one.id));
  const all: Problem[] = [...problems, ...others];
  const said = new Map<string, Said>();
  for (const found of tasks.values()) {
    const { value, problems: wrong } = readTask(files, found);
    const task = value && taskNow(value);
    all.push(...wrong);
    if (!task || !statuses.has(task.status)) continue; // the old version says nothing about one with a lost status either
    const { name, type, status, assignee } = task;
    const epic = type === 'epic' ? value.id : task.epic; // an epic is its own
    said.set(value.id, { name, epics: epic === undefined ? [] : [epic], threads: threadsOf(value), status, assignee });
  }
  for (const found of assets.values()) {
    const { value, problems: wrong } = readAsset(files, found);
    all.push(...wrong);
    if (value) said.set(value.id, { name: value.text.name, epics: value.text.epics, threads: threadsOf(value) });
  }
  return { said, problems: all };
}

test.each(['first', 'later'])(
  'the new files say the same as the old ones: %s',
  (name) => {
    convertProject(open(name));
    const { said, problems } = after();
    expect(problems).toEqual([]);
    expect(Object.fromEntries(said)).toEqual(Object.fromEntries(before(name)));
    const places = look(root);
    convertProject(root); // again
    expect(look(root)).toEqual(places);
  },
  30_000,
);

/** What the converter says while a file has this text. */
const converting = (place: string, text: string) => {
  const file = join(root, place);
  const old = existsSync(file) ? readFileSync(file) : undefined;
  writeFileSync(file, text);
  let said = 'Converted';
  try {
    convertProject(root);
  } catch (error) {
    said = String(error);
  }
  rmSync(file);
  if (old) writeFileSync(file, old);
  return said;
};

/** The text of an asset with other results in all its reports. */
function withResults(place: string, change: (results: readonly unknown[]) => readonly unknown[]): string {
  const said = JSON.parse(readFileSync(join(root, place), 'utf8')) as {
    readonly steps: readonly { readonly report?: { readonly results: readonly unknown[] } }[];
  };
  const steps = said.steps.map((step) =>
    step.report ? { ...step, report: { ...step.report, results: change(step.report.results) } } : step,
  );
  return JSON.stringify({ ...said, steps });
}

test('what is wrong keeps everything from being converted', () => {
  open('first');
  expect(converting('art/a1/asset.json', '{')).toContain("can't be read");
  expect(converting('tasks/activity.jsonl', '{}\n{\n')).toContain('Line 2 of');
  expect(converting('tasks/launch.json', '{ "version": 1 }')).toContain('is not a file of glop');
  expect(converting('tasks/half.json', '{ "format": 5 }')).toContain('half.json: it does not have the form');
  expect(converting('tasks/big.json', TOO_BIG)).toContain('big.json: properties.size');
  const twice = withResults('art/a3/asset.json', (results) => [...results, ...results]);
  expect(converting('art/a3/asset.json', twice)).toMatch(/a3\/asset.json: .* so keep only the one that counts/u);
  const none = withResults('art/a2/asset.json', () => []);
  expect(converting('art/a2/asset.json', none)).toMatch(/a2\/asset.json: .* says nothing, so remove/u);
  const team = readFileSync(join(root, 'team.json'), 'utf8').replaceAll('"bo"', '"a-nn"');
  expect(converting('team.json', team)).toContain('asset.json: Ann could be ann or a-nn, so use one of these IDs');
  expect(look(root).size).toBe(0);
  const somebody = () => {
    writeFileSync(join(root, 'tasks/activity.jsonl'), '');
  };
  expect(() => convertProject(root, somebody)).toThrow('at the same time');
  expect(look(root).size).toBe(0);
}, 30_000);
