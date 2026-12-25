/** Converts the made-up projects of the answer sheet and asks the new files what the old version answered. */
import { afterEach, expect, test } from 'vitest';
import { commentsOf, taskNow } from '#backend/files/history.ts';
import { type Files, outline } from '#backend/files/look.ts';
import type { Problem } from '#backend/files/problems.ts';
import { readAsset, readShared, readTask } from '#backend/files/read.ts';
import { remove } from '#backend/files/sample.ts';
import { readOld } from './old.ts';
import { convert } from './project.ts';
import { before, open, type Said } from './sample.ts';

let root = '';
afterEach(() => {
  remove(root);
});

function threadsOf(saved: Parameters<typeof commentsOf>[0]): Said['threads'] {
  const all = commentsOf(saved);
  const last = (id: string) => all.findLast((one) => one.answers === id && one.resolved !== undefined);
  const firsts = all.filter((one) => one.answers === undefined);
  return Object.fromEntries(firsts.map(({ id }) => [id, last(id)?.resolved ?? false]));
}

/** What the new files say, and everything that is wrong with them. */
function after(files: Files): { said: Map<string, Said>; problems: readonly Problem[] } {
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

/** The new files without writing them, which would take most of the time. */
const inMemory = (files: ReadonlyMap<string, string>): Files => ({
  places: new Map(Array.from(files.keys(), (place) => [place, { size: 0, changed: 0 }])),
  text: (place) => files.get(place) ?? '',
});

test.each(['first', 'later'])('the new files say the same as the old ones: %s', (name) => {
  root = open(name);
  const { files, problems: refused } = convert(readOld(root));
  const { said, problems } = after(inMemory(files));
  expect([...refused, ...problems]).toEqual([]);
  expect(Object.fromEntries(said)).toEqual(Object.fromEntries(before(name)));
});
