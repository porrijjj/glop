/** A record as it is now, in the shapes the rules take. */
import { contentOf } from '#backend/rules/revision.ts';
import type { Asset, Files, Who } from '#backend/rules/shapes.ts';
import type { Task } from '#backend/rules/tasks.ts';
import type { AssetEvent } from './events.ts';
import { History, type Today } from './history.ts';
import type { SavedAsset, SavedTask } from './read.ts';
import { calledOf, whoOf } from './who.ts';

type Commented = Extract<AssetEvent, { what: 'commented' }>;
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

export function assetNow({ id, text, parts, events }: SavedAsset, history = new History(events), today?: Today): Asset {
  const { canceled } = history;
  const { fork } = text;
  const steps = (plan: typeof text.steps, part?: string) =>
    plan.map((one) =>
      Object.assign(part === undefined ? {} : { part }, one, history.step(keyOf(part, one.stage), today)),
    );
  return {
    type: text.type,
    tags: text.tags,
    project_tags: text.project_tags,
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
    ...(text.data && { data: text.data }),
  };
}

/** None for a task whose first event is missing, since nothing then says where it stands. */
export function taskNow({ text, events }: SavedTask): Task | undefined {
  const status = events.findLast((event) => event.what === 'moved' || event.what === 'created')?.to;
  const assignee = events.findLast((event) => event.what === 'assigned')?.to ?? undefined;
  if (status === undefined) return undefined;
  const { type, name, about, requested_by, epic, branch, pull_request, mentions, files, properties } = text;
  return {
    type,
    name,
    ...(about !== null && { about }),
    status,
    requested_by: calledOf(requested_by),
    ...(assignee && { assignee: calledOf(assignee) }),
    ...(branch !== null && { branch }),
    ...(pull_request !== null && { pull_request }),
    properties,
    ...(epic !== null && { epic }),
    mentions,
    files,
  };
}

export function commentsOf({ events }: Pick<SavedAsset | SavedTask, 'events'>): Comment[] {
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
