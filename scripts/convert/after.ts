/** Says what new files say, in the words of the answer sheet. */
import { commentsOf, taskNow } from '#backend/files/history.ts';
import { type Files, outline } from '#backend/files/look.ts';
import type { Problem } from '#backend/files/problems.ts';
import { readAsset, readShared, readTask } from '#backend/files/read.ts';
import type { Area } from '#backend/rules/shapes.ts';
import type { Said } from './sample.ts';
import { standing } from './standing.ts';

function threadsOf(saved: Parameters<typeof commentsOf>[0]): Said['threads'] {
  const all = commentsOf(saved);
  const last = (id: string) => all.findLast((one) => one.answers === id && one.resolved !== undefined);
  const firsts = all.filter((one) => one.answers === undefined);
  return Object.fromEntries(firsts.map(({ id }) => [id, last(id)?.resolved ?? false]));
}

/** What the new files say, and everything that is wrong with them. */
export function after(files: Files, areas: readonly Area[]): { said: Map<string, Said>; problems: readonly Problem[] } {
  const { tasks, assets, problems } = outline(files);
  const { value: shared, problems: others } = readShared(files);
  const statuses = new Set(shared.statuses?.statuses.map((one) => one.id));
  const users = Array.from(shared.team, ([id, user]) => ({ id, name: user.name, type: user.type, about: user.about }));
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
    const area = areas.find((one) => one.id === value?.text.area);
    if (!value || !area) continue;
    const { name, epics } = value.text;
    said.set(value.id, { name, epics, threads: threadsOf(value), ...standing(area, value, users) });
  }
  return { said, problems: all };
}
