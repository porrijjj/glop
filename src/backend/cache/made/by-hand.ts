/** What the cache keeps of work that somebody moves by hand. */
import { type Item, kindOfWork } from '#backend/cache/item.ts';
import { byHandNow } from '#backend/files/now.ts';
import type { Read, SavedByHand } from '#backend/files/read.ts';
import { filesProblems } from './comment-files.ts';
import { type Choosing, coverByHand } from './cover.ts';
import { valuesProblems } from './property-problems.ts';
import { recordItem } from './record.ts';
import { byHandProblems } from '#backend/rules/by-hand.ts';
import { assigneeOf } from './turn.ts';
import { isLost, told, unreadable } from './unreadable.ts';

/** What it needs to know besides the record. */
export interface AroundByHand extends Choosing {
  readonly setup: Parameters<typeof recordItem>[2];
}

export function byHandItem({ value: saved, problems }: Read<SavedByHand>, around: AroundByHand): Item {
  const { setup } = around;
  const { statuses, properties, collections } = setup;
  const now = byHandNow(saved);
  const wrong = now ? byHandProblems(setup, now) : [];
  const { type, text } = saved;
  if (!now || wrong.length > 0 || isLost(problems))
    return unreadable(saved, { name: text.name, kind: kindOfWork(type), problems: [...told(problems), ...wrong] });

  const cover = coverByHand(saved, around);
  const category = statuses.find((one) => one.id === now.status)?.category ?? 'to-do';
  return recordItem(
    saved,
    {
      status: { id: now.status, category },
      choice: collections.ids.choice('', 'status', now.status),
      row: cover ? { cover } : {},
      assignees: assigneeOf(setup, saved, category),
      problems: [...told(problems), ...valuesProblems(saved, saved, properties), ...filesProblems(saved)],
    },
    setup,
  );
}
