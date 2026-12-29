/** What the cache keeps of an epic or a task. */
import { type Item, kindOfWork } from '#backend/cache/item.ts';
import { taskNow } from '#backend/files/now.ts';
import type { Read, SavedTask } from '#backend/files/read.ts';
import { filesProblems } from './comment-files.ts';
import { type Choosing, coverOfTask } from './cover.ts';
import { valuesProblems } from './property-problems.ts';
import { recordItem } from './record.ts';
import { taskProblems } from '#backend/rules/tasks.ts';
import { assigneeOf } from './turn.ts';
import { isLost, told, unreadable } from './unreadable.ts';

/** What it needs to know besides the task. */
export interface AroundTask extends Choosing {
  readonly setup: Parameters<typeof recordItem>[2];
}

export function taskItem({ value: saved, problems }: Read<SavedTask>, around: AroundTask): Item {
  const { setup } = around;
  const { statuses, properties, collections } = setup;
  const task = taskNow(saved);
  const wrong = task ? taskProblems(setup, task) : [];
  const { type, text } = saved;
  if (!task || wrong.length > 0 || isLost(problems))
    return unreadable(saved, { name: text.name, kind: kindOfWork(type), problems: [...told(problems), ...wrong] });

  const cover = coverOfTask(saved, around);
  const category = statuses.find((one) => one.id === task.status)?.category ?? 'to-do';
  return recordItem(
    saved,
    {
      status: { id: task.status, category },
      choice: collections.ids.choice('', 'status', task.status),
      facts: { mentions: text.mentions },
      row: cover ? { cover } : {},
      names: { assignee: assigneeOf(setup, saved, category) },
      problems: [...told(problems), ...valuesProblems(saved, saved, properties), ...filesProblems(saved)],
    },
    setup,
  );
}
