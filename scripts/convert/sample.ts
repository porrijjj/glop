/** The made-up projects of the answer sheet, as the old version saved them. */
import { mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { newProject } from '#backend/files/sample.ts';
import type { Area } from '#backend/rules/shapes.ts';

type Input = Readonly<Record<string, { readonly text: string; readonly at?: number }>>;
const SHEET = join(import.meta.dirname, '../../backend/answers/sheet/records');
const HOME = 'project/';

const inputOf = (name: string) => JSON.parse(readFileSync(join(SHEET, `${name}.project.json`), 'utf8')) as Input;

/** The areas of its assets. */
export const areasOf = (name: string): Area[] =>
  Object.entries(inputOf(name)).flatMap(([place, { text }]) =>
    place.endsWith('/area.json') ? [JSON.parse(text) as Area] : [],
  );

/** Puts an old project into a folder, or only some of its files. Those it converts all end like this. */
export function open(name: string, which = /\.jsonl?$/u): string {
  const root = newProject();
  const wanted = Object.entries(inputOf(name)).filter(([place]) => place.startsWith(HOME) && which.test(place));
  for (const [place, { text, at }] of wanted) {
    const file = join(root, place.slice(HOME.length));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    if (at !== undefined) utimesSync(file, at, at);
  }
  return root;
}
