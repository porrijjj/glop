/**
 * How agents learn that there is glop. Their apps look for skills in these folders of whoever uses this computer. Each that
 * glop writes there only says when to use it and what to type, so the text itself is always that of the installed version.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { whyNot } from '#backend/files/saving.ts';
import { typedFor, withGuide } from './guides.ts';
import { findExtensions } from './installed.ts';

const PLACES = ['.agents/skills', '.claude/skills'];
const GLOP = 'glop';
const FILE = 'SKILL.md';
/** Whoever wrote a skill without this line keeps it. */
const OURS = '<!-- glop writes this file, so whatever you change in it is lost. -->';

const ABOUT =
  'Find, plan, make, hand in or review the tasks, epics and assets of a project. Use it in every project that has a folder glop with a project.json.';

const textOf = (name: string, about: string, typed: string) => `---
name: ${name}
description: ${JSON.stringify(about)}
---

${OURS}

Run \`${typed}\` and follow what it says.
`;

/** What each skill says, by its name. */
function wantedOn(home: string): ReadonlyMap<string, string> {
  const others = withGuide(findExtensions(home)()).map(({ id, about = '' }): [string, string] => {
    const name = `${GLOP}-${id}`;
    return [name, textOf(name, about, typedFor(id))];
  });
  return new Map([[GLOP, textOf(GLOP, ABOUT, typedFor())], ...others]);
}

const isOurs = (folder: string) => {
  const file = join(folder, FILE);
  return existsSync(file) && readFileSync(file, 'utf8').includes(OURS);
};

function take(folder: string): void {
  if (!isOurs(folder)) return;
  rmSync(join(folder, FILE));
  if (readdirSync(folder).length === 0) rmdirSync(folder);
}

/** Gives why it is not there, when it isn't. */
function put(folder: string, text: string): string[] {
  if (existsSync(folder) && !isOurs(folder) && readdirSync(folder).length > 0)
    return [`${folder} is not from glop, so it stays as it is, and agents don't find what glop would write there`];
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, FILE), text);
  return [];
}

function writeIn(all: string, wanted: ReadonlyMap<string, string>): string[] {
  try {
    const there = existsSync(all) ? readdirSync(all) : [];
    for (const name of there) if (name.startsWith(`${GLOP}-`) && !wanted.has(name)) take(join(all, name));
    return Array.from(wanted, ([name, text]) => put(join(all, name), text)).flat();
  } catch (error) {
    return [`Agents may not find glop, because ${whyNot(all, error)}`];
  }
}

/** Makes them say what is installed now. Gives what somebody should know, one sentence each. */
export function writeSkills(home: string): string[] {
  const wanted = wantedOn(home);
  return PLACES.flatMap((place) => writeIn(join(home, place), wanted));
}
