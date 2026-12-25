/**
 * How agents learn that there is glop. Their apps look for skills in these folders of whoever uses this computer. Each that
 * glop writes there only says when to use it and what to type, so the text itself is always that of the installed version.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { AtHome } from '#backend/files/at-home.ts';
import { whyNot } from '#backend/files/saving.ts';
import { typedFor, withGuide } from './guides.ts';
import { findExtensions } from './installed.ts';

const PLACES = ['.agents/skills', '.claude/skills'];
/** Where glop wrote its first skills. Whoever deletes them after that doesn't want them, so they don't come back by themselves. */
const first = new AtHome('skills.json', z.array(z.string()));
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

/** Whether somebody else has a skill there, or anything. */
const isTaken = (folder: string) => existsSync(folder) && !isOurs(folder) && readdirSync(folder).length > 0;

/** Gives whether that is new. */
function put(folder: string, text: string): boolean {
  const file = join(folder, FILE);
  const isNew = !existsSync(file);
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, text);
  return isNew;
}

interface Written {
  /** The names of those that were not there before. */
  readonly added: readonly string[];
  /** Why some are not there, one sentence each. */
  readonly why: readonly string[];
}

function writeIn(all: string, wanted: ReadonlyMap<string, string>): Written {
  try {
    const there = existsSync(all) ? readdirSync(all) : [];
    for (const name of there) if (name.startsWith(`${GLOP}-`) && !wanted.has(name)) take(join(all, name));
    const { taken = [], free = [] } = Object.groupBy(wanted, ([name]) => (isTaken(join(all, name)) ? 'taken' : 'free'));
    return {
      added: free.filter(([name, text]) => put(join(all, name), text)).map(([name]) => name),
      why: taken.map(
        ([name]) =>
          `${join(all, name)} is not from glop, so it stays as it is, and agents don't find what glop would write there`,
      ),
    };
  } catch (error) {
    return { added: [], why: [`Agents may not find glop, because ${whyNot(all, error)}`] };
  }
}

/** Makes them say what is installed now. Gives what somebody should know, one sentence each. */
export function writeSkills(home: string): string[] {
  const wanted = wantedOn(home);
  const all = PLACES.map((place) => join(home, place)).map((place) => ({ place, done: writeIn(place, wanted) }));
  const added = Map.groupBy(
    all.filter(({ done }) => done.added.length > 0),
    ({ done: { added: names } }) => `${names.length > 1 ? 'skills' : 'skill'} ${names.join(' and ')}`,
  );
  return [
    ...Array.from(
      added,
      ([names, places]) => `Agents find the ${names} in ${places.map(({ place }) => place).join(' and ')}`,
    ),
    ...all.flatMap(({ done }) => done.why),
  ];
}

/** So that agents find glop before any extension is installed. Gives what somebody should know, and nothing after the first time. */
export function writeFirstSkills(home: string): string[] {
  const lines: string[] = [];
  try {
    if (first.read(home)) return [];
    first.change(home, (before) => {
      if (before) return before; // another glop was faster
      lines.push(...writeSkills(home));
      return PLACES.filter((place) => isOurs(join(home, place, GLOP)));
    });
  } catch {
    // An agent may be kept out of this folder, and has found glop anyway. The next start tries again
  }
  return lines;
}
