/** What the cache keeps of an epic or a task. */
import type { Item } from '#backend/cache/item.ts';
import { taskNow } from '#backend/files/now.ts';
import type { Found } from '#backend/files/look.ts';
import type { Read, SavedTask } from '#backend/files/read.ts';
import { filesProblems } from './comment-files.ts';
import { strangeValues, wrongValues } from './property-facts.ts';
import { recordItem } from './record.ts';
import { type AroundTask, factsOf, shownOf, wordsOf } from './task-facts.ts';
import { taskProblems } from '#backend/rules/tasks.ts';
import { isLost, told, unreadable } from './unreadable.ts';

export function taskItem(
  found: Found,
  { value: saved, problems }: Read<SavedTask | undefined>,
  around: AroundTask,
): Item {
  const { setup } = around;
  const { statuses, properties, collections } = setup;
  const task = saved && taskNow(saved);
  const wrong =
    saved && task ? taskProblems(setup, task, wrongValues(saved.text.properties, task.type, properties)) : [];
  if (!saved || !task || wrong.length > 0 || isLost(problems))
    return unreadable(found, { name: saved?.text.name, kind: 'tasks', problems: [...told(problems), ...wrong] });

  const { text } = saved;
  const { epic } = text;
  const category = statuses.find((one) => one.id === task.status)?.category ?? 'to-do';
  return recordItem(saved, {
    area: '',
    type: text.type,
    status: { id: task.status, category },
    choice: collections.ids.choice('', 'status', task.status),
    facts: factsOf(text, setup),
    words: wordsOf(text, setup),
    row: shownOf(saved, around),
    names: { ...(epic !== null && { epic }), ...(task.assignee !== undefined && { assignee: task.assignee }) },
    problems: [...told(problems), ...strangeValues(text.properties, properties), ...filesProblems(saved)],
  });
}
