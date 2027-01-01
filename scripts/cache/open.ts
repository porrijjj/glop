/** Puts the made-up project in `project.json` into a folder, for tests that only look at it. */
import { readFileSync, utimesSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll } from 'vitest';
import type { Installed } from '#backend/cache/from.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { extensionIn } from '#backend/files/extension.ts';
import { chosenIn } from '#backend/files/needs.ts';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { own } from '#scripts/own.ts';

const HOME = 'project/';
const EXTENSION = '/extension.json';

type Files = Readonly<Record<string, { readonly text: string; readonly at?: number }>>;
/** The files of the project, some with the time they were changed, and of the extensions it needs. */
const FILES = Object.entries(JSON.parse(readFileSync(join(import.meta.dirname, 'project.json'), 'utf8')) as Files);

/** The extensions the project can have, with what they bring to its records. */
export function installedOf(): Pick<Installed, 'extensions' | 'properties' | 'choices'> {
  const ours = chosenIn(own);
  const others = FILES.flatMap(([place, { text }]) => {
    if (!place.endsWith(EXTENSION)) return [];
    const { id } = JSON.parse(text) as { readonly id: string };
    return [extensionIn(id, dirname(place), text, ours)];
  });
  const extensions = [...ours, ...others];
  const { properties, choices } = broughtBy(extensions, []);
  return { extensions, properties, choices };
}

/** Nothing here changes it, and making it takes most of the time. */
let made: string | undefined;
afterAll(() => {
  if (made !== undefined) remove(made);
});

export function open(): string {
  if (made !== undefined) return made;
  made = newProject();
  for (const [full, { text, at }] of FILES.filter(([place]) => place.startsWith(HOME))) {
    const place = full.slice(HOME.length);
    put(made, place, text);
    if (at !== undefined) utimesSync(join(made, place), at, at);
  }
  return made;
}
