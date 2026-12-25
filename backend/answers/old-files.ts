/** Reads what the old version answered. It kept in one file what has a file or a folder of its own now. */
import { readFileSync } from 'node:fs';

const NOW: readonly (readonly [string, string])[] = [
  ['tasks.json has no status', 'statuses.json has no status'],
  ['tasks.json has no property', 'properties.json has no property'],
  ['from tags.json', 'from glop/tags'],
  ['name in team.json', 'name in glop/team'],
];

/** With the names that the files have today. */
export const readAnswers = (file: string): string =>
  NOW.reduce((text, [before, after]) => text.replaceAll(before, after), readFileSync(file, 'utf8'));
