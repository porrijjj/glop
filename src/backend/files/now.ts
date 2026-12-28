/** A record as it is now, in the shapes the rules take. */
import { contentOf } from '#backend/rules/revision.ts';
import type { StagedWork, Files, Who } from '#backend/rules/shapes.ts';
import type { Task } from '#backend/rules/tasks.ts';
import type { StagedEvent } from './events.ts';
import { History } from './history.ts';
import type { SavedStaged, SavedTask } from './read.ts';
import { valuesOf } from './values.ts';
import { calledOf, whoOf } from './who.ts';
import type { Today } from './works.ts';

type Commented = Extract<StagedEvent, { what: 'commented' }>;
interface Comment extends Pick<Commented, 'file' | 'deleted' | 'question' | 'closed' | 'reactions'> {
  readonly id: string;
  readonly at: string;
  readonly who?: Who;
  readonly text?: string;
  readonly files?: Files;
  readonly answers?: string;
  readonly resolved?: boolean;
  /** What each user chose who has answered its question. */
  readonly answered?: readonly { readonly by: string; readonly option: string | null }[];
}

const keyOf = (part: string | undefined, stage: string) => (part === undefined ? stage : `${part}.${stage}`);

export function stagedNow(
  { id, stagedType, text, parts, events }: SavedStaged,
  history = new History(events),
  today?: Today,
): StagedWork {
  const { canceled } = history;
  const { fork } = text;
  const steps = (plan: typeof text.steps, part?: string) =>
    plan.map((one) =>
      Object.assign(part === undefined ? {} : { part }, one, history.step(keyOf(part, one.stage), today)),
    );
  return {
    type: stagedType,
    properties: valuesOf({ text, events }),
    id,
    name: text.name,
    ...(text.about !== null && { about: text.about }),
    ...(canceled && { canceled: { who: whoOf(canceled.who), at: canceled.at.toISOString(), why: canceled.why } }),
    ...(fork && {
      fork: {
        ...fork,
        inherited: Object.fromEntries(
          Object.entries(fork.inherited).map(([step, handIn]) => [
            step,
            handIn === null ? contentOf({}) : history.holds(handIn),
          ]),
        ),
      },
    }),
    ...(parts.size > 0 && {
      parts: Array.from(parts, ([part, { name, parent }]) => ({ id: part, name, ...(parent !== null && { parent }) })),
    }),
    steps: [...steps(text.steps), ...Array.from(parts, ([part, { steps: plan }]) => steps(plan, part)).flat()],
    ...(history.had && { had: history.had }),
    ...(text.data && { data: text.data }),
  };
}

/** None for a task whose first event is missing, since nothing then says where it stands. */
export function taskNow({ text, events }: SavedTask): Task | undefined {
  const status = events.findLast((event) => event.what === 'moved' || event.what === 'created')?.to;
  if (status === undefined) return undefined;
  const { type, name, about, mentions, files } = text;
  return {
    type,
    name,
    ...(about !== null && { about }),
    status,
    properties: valuesOf({ text, events }),
    mentions,
    files,
  };
}

export function commentsOf({ events }: Pick<SavedStaged | SavedTask, 'events'>): Comment[] {
  const answers = Map.groupBy(
    events.flatMap((event) => (event.what === 'answered' ? event : [])),
    ({ comment }) => comment,
  );
  return events.flatMap((event) => {
    if (event.what !== 'commented') return [];
    const { what: _, happened_at: _late, order: _order, at, who, ...said } = event;
    const answered = answers.get(event.id)?.map((one) => ({ by: calledOf(one.who), option: one.option }));
    return [{ at: at.toISOString(), ...(who && { who: whoOf(who) }), ...said, ...(answered && { answered }) }];
  });
}
