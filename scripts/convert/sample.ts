/** The made-up projects of the answer sheet, as the old version saved them, and what it answered about them. */
import { mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { newProject } from '#backend/files/sample.ts';
import { assetId, eventId, taskId, userId } from './names.ts';

type Input = Readonly<Record<string, { readonly text: string; readonly at?: number }>>;
const SHEET = join(import.meta.dirname, '../../backend/answers/sheet/records');
const HOME = 'project/';

/** Puts an old project into a folder, or only some of its files. Those it converts all end like this. */
export function open(name: string, which = /\.jsonl?$/u): string {
  const root = newProject();
  const input = JSON.parse(readFileSync(join(SHEET, `${name}.project.json`), 'utf8')) as Input;
  const wanted = Object.entries(input).filter(([place]) => place.startsWith(HOME) && which.test(place));
  for (const [place, { text, at }] of wanted) {
    const file = join(root, place.slice(HOME.length));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    if (at !== undefined) utimesSync(file, at, at);
  }
  return root;
}

interface Answer {
  readonly record: string;
  readonly type: string;
  readonly name: string;
  readonly status: string;
  readonly properties: { readonly assignee?: string; readonly epic?: readonly string[] };
  readonly comments: Readonly<Record<string, boolean>>;
}

/** One record, as short as both sides can say it. */
export interface Said {
  readonly name: string;
  readonly epics: readonly string[];
  /** Each thread by its first comment, and whether it is resolved. */
  readonly threads: Readonly<Record<string, boolean>>;
  readonly status?: string;
  readonly assignee?: string | undefined;
}

/** What the old version answered, with the IDs of today. */
export function before(name: string): Map<string, Said> {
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
