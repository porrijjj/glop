/** What the cache keeps of an epic or a task. */
import type { Item } from '#backend/cache/item.ts';
import { taskNow } from '#backend/files/now.ts';
import type { Read, SavedTask } from '#backend/files/read.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { filesProblems } from './comment-files.ts';
import { type Choosing, coverOfTask } from './cover.ts';
import { valuesProblems } from './property-problems.ts';
import { recordItem } from './record.ts';
import { taskProblems } from '#backend/rules/tasks.ts';
import { isLost, told, unreadable } from './unreadable.ts';

type Found = Parameters<typeof unreadable>[0];

/** What it needs to know besides the task. */
export interface AroundTask extends Choosing {
  readonly setup: Setup;
}

export function taskItem(
  found: Found,
  { value: saved, problems }: Read<SavedTask | undefined>,
  around: AroundTask,
): Item {
  const { setup } = around;
  const { statuses, properties, collections } = setup;
  const task = saved && taskNow(saved);
  const wrong = task ? taskProblems(setup, task) : [];
  if (!saved || !task || wrong.length > 0 || isLost(problems))
    return unreadable(found, { name: saved?.text.name, kind: 'tasks', problems: [...told(problems), ...wrong] });

  const { text } = saved;
  const cover = coverOfTask(saved, around);
  const category = statuses.find((one) => one.id === task.status)?.category ?? 'to-do';
  return recordItem(
    saved,
    {
      type: text.type,
      status: { id: task.status, category },
      choice: collections.ids.choice('', 'status', task.status),
      facts: { mentions: text.mentions },
      row: cover ? { cover } : {},
      names: {},
      problems: [...told(problems), ...valuesProblems(saved, { type: text.type }, properties), ...filesProblems(saved)],
    },
    setup,
  );
}
