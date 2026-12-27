/** Finds and reads the old files, one at a time. */
import { type Dirent, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { isProject } from '#backend/files/look.ts';
import { HOME, MADE } from '#backend/files/places.ts';
import type { Formats } from '#backend/rules/formats.ts';

/** Somebody has to correct something first. The message says what. */
export class Wrong extends Error {
  override name = 'Wrong';
}

const SKIP = new Set([
  '.git',
  MADE,
  'dist',
  '.venv',
  'venv',
  'node_modules',
  '__pycache__',
  '.cache',
  '.ruff_cache',
  '.pytest_cache',
]);

/**
 * Every file that may be ours. A link, another checkout, a project that is converted already, an exported dashboard
 * and what an earlier run made are not looked into.
 */
export function* walk(root: string, folder = root): Generator<string> {
  const rows: Dirent[] = readdirSync(folder, { withFileTypes: true });
  const names = new Set(rows.map((row) => row.name));
  const isOthers = names.has('.git') || isProject(folder) || (names.has('version.js') && names.has('feeds'));
  if (folder !== root && isOthers) return;
  for (const row of rows) {
    const place = join(folder, row.name);
    if (row.isFile()) yield place;
    else if (row.isDirectory() && !SKIP.has(row.name) && place !== join(root, HOME)) yield* walk(root, place);
  }
}

/** Windows finds a file by its name in any case. */
export const isJson = (file: string): boolean => /\.json$/iu.test(file);

export const textOf = (file: string): string => readFileSync(file, 'utf8').replace(/^\u{FEFF}/u, '');

/** What a text says, or nothing when it isn't JSON. */
function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
export const json = (file: string): unknown => parsed(textOf(file));
export const jsonIf = (file: string): unknown => (existsSync(file) ? json(file) : undefined);

/** Each line of a log with its number. An empty one says nothing, and neither does half a line that a stopped program left at the end. */
export function linesOf(folder: string): { readonly n: number; readonly value: unknown }[] {
  const file = logAt(folder);
  if (!existsSync(file)) return [];
  const lines = readFileSync(file, 'utf8').split('\n');
  return lines.flatMap((line, n) => {
    const value = parsed(line);
    const isHalf = n === lines.length - 1 && value === undefined;
    return line.trim() === '' || isHalf ? [] : [{ n: n + 1, value }];
  });
}
export const logAt = (folder: string): string => join(folder, 'activity.jsonl');
export const logIn = (folder: string): Formats['activity'][] =>
  linesOf(folder).map(({ value }) => value as Formats['activity']);

/** Each file of Glopper in a folder, by its name. */
export const allIn = (folder: string): [id: string, file: string][] =>
  existsSync(folder)
    ? readdirSync(folder)
        .filter(isJson)
        .toSorted()
        .map((file) => [parse(file).name, join(folder, file)])
    : [];
