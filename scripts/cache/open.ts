/** Puts the made-up projects in `projects` into a folder, for tests that only look at them. */
import { readFileSync, utimesSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll } from 'vitest';
import { extensionIn, type InstalledExtension } from '#backend/files/extension.ts';
import { newProject, put, remove } from '#backend/files/sample.ts';

const PROJECTS = join(import.meta.dirname, 'projects');
const HOME = 'project/';
const EXTENSION = '/extension.json';

type Files = Readonly<Record<string, { readonly text: string; readonly at?: number }>>;
/** The files of a project, some with the time they were changed, and of the extensions it needs. */
const filesOf = (name: string) =>
  Object.entries(JSON.parse(readFileSync(join(PROJECTS, `${name}.json`), 'utf8')) as Files);

export const installedOf = (name: string): InstalledExtension[] =>
  filesOf(name).flatMap(([place, { text }]) => {
    if (!place.endsWith(EXTENSION)) return [];
    const { id } = JSON.parse(text) as { readonly id: string };
    return [extensionIn(id, dirname(place), text)];
  });

/** By name. Nothing here changes one, and making it takes most of the time. */
const roots = new Map<string, string>();
afterAll(() => {
  for (const root of roots.values()) remove(root);
});

export function open(name: string): string {
  const known = roots.get(name);
  if (known !== undefined) return known;
  const root = newProject();
  roots.set(name, root);
  for (const [full, { text, at }] of filesOf(name).filter(([place]) => place.startsWith(HOME))) {
    const place = full.slice(HOME.length);
    put(root, place, text);
    if (at !== undefined) utimesSync(join(root, place), at, at);
  }
  return root;
}
