/** What the cache keeps of an epic or a task. */
import type { Item } from '#backend/cache/item.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { taskNow } from '#backend/files/history.ts';
import type { Found } from '#backend/files/look.ts';
import type { Read, SavedTask } from '#backend/files/read.ts';
import { filesProblems } from './comment-files.ts';
import { recordItem, spanOf } from './record.ts';
import { factsOf, wordsOf } from './task-facts.ts';
import { taskProblems } from '#backend/rules/tasks.ts';
import { told, unreadable } from './unreadable.ts';

const NO_START = 'Its first event is missing, so nobody knows where it stands. Bring it back with Git';

export function taskItem(found: Found, { value: saved, problems }: Read<SavedTask | undefined>, setup: Setup): Item {
  const { tasks, collections } = setup;
  const task = saved && taskNow(saved);
  const wrong = [...told(problems), ...(saved && !task ? [NO_START] : []), ...(task ? taskProblems(tasks, task) : [])];
  if (!saved || !task || wrong.length > 0)
    return unreadable(found, { name: saved?.text.name, kind: 'tasks', problems: wrong });

  const { text, events } = saved;
  const { epic, pull_request: pull } = text;
  const category = tasks.statuses.find((one) => one.id === task.status)?.category ?? 'to-do';
  return recordItem(saved, {
    area: '',
    type: text.type,
    status: { id: task.status, category },
    choice: collections.ids.choice('', 'status', task.status),
    at: spanOf(events.map((event) => event.at.getTime()))[1],
    facts: factsOf(text, setup),
    words: wordsOf(text, setup),
    row: { ...(pull !== null && { links: { 'pull-request': pull } }) },
    names: { ...(epic !== null && { epic }), ...(task.assignee !== undefined && { assignee: task.assignee }) },
    problems: filesProblems(saved),
  });
}
