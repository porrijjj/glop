/** Checks the old files the way the old version does, so nothing in them is left out without a word. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { definitions } from '#backend/rules/definitions.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { declaredProblems } from '#backend/rules/tags.ts';
import { tasksProblems } from '#backend/rules/tasks.ts';
import { teamProblems } from '#backend/rules/team.ts';
import { allIn, json, linesOf, logAt, Wrong } from './old-files.ts';

const FOLDER = join(import.meta.dirname, '../../schema');
const about = (name: string) => `${name}.schema.json`;

const ajv = new Ajv2020({ strict: false, allErrors: true });
ajv.addFormat('date-time', (text: string) => !Number.isNaN(Date.parse(text)));
ajv.addSchema({ enum: definitions.calculated.flatMap(({ how, id }) => (how === 'info' ? [id] : [])) }, 'event-info');
for (const file of readdirSync(FOLDER))
  ajv.addSchema({ ...(JSON.parse(readFileSync(join(FOLDER, file), 'utf8')) as object), $id: file });

/** What is wrong with a file by itself. */
function shapeProblems(name: keyof Formats, value: unknown): string[] {
  if (value === undefined) return ["it can't be read, so correct it first"];
  const isFile = name !== 'activity'; // a line of a log has no format
  const number = typeof value === 'object' && value !== null && 'format' in value ? value.format : undefined;
  if (isFile && number === undefined)
    return ['it has no format, so it is not a file of glop. Move it somewhere else first'];
  if (ajv.validate(about(name), value)) return [];
  const rows = ajv.errors ?? [];
  const other = rows.find((one) => one.instancePath === '/format');
  if (other)
    return [`it has the format ${String(number)}, and only ${String(other.params['allowedValue'])} can be converted`];
  // An error of a choice only repeats those of what was chosen
  const own = rows.filter(({ keyword }) => keyword !== 'if');
  return own.map(({ instancePath, message = '', params }) => {
    const [extra] = Object.values(params as Record<string, unknown>);
    const named = message.includes('additional') ? `: ${String(extra)}` : '';
    return `${instancePath.slice(1).replaceAll('/', '.') || 'it'} ${message}${named}`;
  });
}

interface Row {
  readonly name: keyof Formats;
  readonly file: string;
  /** Which line of a log. */
  readonly line?: number;
  readonly value: unknown;
}

const rowOf = (name: keyof Formats, file: string): Row => ({ name, file, value: json(file) });
const rowIf = (name: keyof Formats, file: string): Row[] => (existsSync(file) ? [rowOf(name, file)] : []);
const commentsIn = (folder: string) => allIn(folder).map(([, file]) => rowOf('comment', file));
const logOf = (folder: string): Row[] =>
  linesOf(folder).map(({ n, value }) => ({ name: 'activity', file: logAt(folder), line: n, value }));

/** Every file of a project that says something. `tasks` is the folder of its tasks. */
function rowsOf(root: string, tasks: string, assets: readonly string[]): Row[] {
  return [
    ...rowIf('layout', join(root, 'dashboard.json')),
    ...rowIf('team', join(root, 'team.json')),
    ...rowIf('tags', join(root, 'tags.json')),
    ...allIn(tasks).map(([, file]) => rowOf(basename(file) === 'tasks.json' ? 'tasks' : 'task', file)),
    ...allIn(tasks).flatMap(([id]) => commentsIn(join(tasks, 'comments', id))),
    ...logOf(tasks),
    ...assets.flatMap((file) => {
      const folder = dirname(file);
      return [
        rowOf('asset', file),
        ...commentsIn(join(folder, 'comments')),
        ...rowIf('reviews', join(folder, 'reviews.json')),
        ...logOf(folder),
      ];
    }),
  ];
}

/** What a project's own lists have to be, besides their form. */
const listProblems: { readonly [Name in keyof Formats]?: (value: Formats[Name]) => readonly string[] } = {
  team: teamProblems,
  tags: (tags) => declaredProblems(tags, 'project'),
  tasks: tasksProblems,
};

/** Refuses every file that the old version refuses, all of them at once. */
export function confirmOld(root: string, tasks: string, assets: readonly string[]): void {
  const rows = rowsOf(root, tasks, assets);
  const placeOf = ({ file, line }: Row) =>
    `${relative(root, file).replaceAll('\\', '/')}${line === undefined ? '' : `, line ${line}`}`;
  const say = (problemsOf: (row: Row) => readonly string[]) => {
    const problems = rows.flatMap((row) => problemsOf(row).map((why) => `${placeOf(row)}: ${why}`));
    if (problems.length > 0) throw new Wrong(problems.join('\n'));
  };
  say(({ name, value }) => shapeProblems(name, value));
  say(({ name, value }) => (listProblems[name] as ((one: unknown) => readonly string[]) | undefined)?.(value) ?? []);
}

/** Refuses a file by itself. */
export function confirm(name: keyof Formats, file: string): void {
  const problems = shapeProblems(name, json(file)).map((why) => `${file}: ${why}`);
  if (problems.length > 0) throw new Wrong(problems.join('\n'));
}
