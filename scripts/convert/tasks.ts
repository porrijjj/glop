/** Converts a task or an epic. */
import type { TaskEvent } from '#backend/files/events.ts';
import type * as formats from '#backend/files/formats.ts';
import type { Happened } from '#backend/files/read.ts';
import { knownSpot } from '#calls/shapes/activity.ts';
import { assetId, eventId, type People, taskId } from './names.ts';
import type { Line, OldComment, OldRecord, OldTask } from './old.ts';
import { Timeline } from './timeline.ts';

type Listed = NonNullable<OldTask['files']>[number];
/** Gives a file of the old project a place among the files of an event, or of the task itself. */
export type Move = (path: string) => string;

interface Told {
  readonly at: number;
  readonly to: string | null;
  readonly who: Line['who'];
}

/** What a log says about one name in it, without what it says twice. */
export function toldOf(log: readonly Line[], name: string): Told[] {
  const all = log.flatMap(({ at, of, to, who }) => {
    const now = of === undefined && to !== null && typeof to === 'object' ? to[name] : of === name ? to : undefined;
    return typeof now === 'string' || now === null ? [{ at: Date.parse(at), to: now, who }] : [];
  });
  return all.filter((one, n) => one.to !== (all[n - 1]?.to ?? null));
}

type Said = Exclude<Listed, string>;
type Origin = NonNullable<Said['tools']>[number];

/** With `move`, every path in it changes too. */
function fileFrom(file: Listed, move: Move) {
  const origin = (one: Origin) => ({
    ...one,
    ...(one.path !== undefined && { path: move(one.path) }),
    ...(one.license && {
      license: { ...one.license, ...(one.license.copy !== undefined && { copy: move(one.license.copy) }) },
    }),
  });
  if (typeof file === 'string') return { path: move(file) };
  const { sources, tools, ...rest } = file;
  return {
    ...rest,
    ...('path' in rest && { path: move(rest.path) }),
    ...(sources !== undefined && { sources: sources === 'none' ? sources : sources.map(origin) }),
    ...(tools && { tools: tools.map(origin) }),
  };
}

/** The old version knew every spot, so another one is a mistake in its file. */
const aboutFrom = ({ spot, ...rest }: NonNullable<OldComment['about']>) => ({
  ...rest,
  ...(spot && { spot: knownSpot.parse(spot) }),
});

/** A comment without its time, which is in the name of its file, and without its status, which is worked out. */
export function commentFrom(record: string, comment: OldComment, people: People, move: Move) {
  const { format: _, at: _at, id: _id, status: _status, who, files, about, answers, ...rest } = comment;
  return {
    what: 'commented' as const,
    ...(who && { who: people.who(who) }),
    ...rest,
    ...(files && { files: files.map((file) => fileFrom(file, move)) }),
    ...(about && { file: aboutFrom(about) }),
    ...(answers !== undefined && { answers: eventId(record, 'comment', answers) }),
  };
}

export function convertTask(
  id: string,
  { said, first, last, comments, log }: OldRecord<OldTask>,
  people: People,
  moveFor: (id: string) => Move,
): { text: formats.Task; events: Happened<TaskEvent>[] } {
  const events = new Timeline<TaskEvent>();
  const add = (kind: string, one: Told, n: number, event: TaskEvent) => {
    events.add(eventId(id, kind, String(n)), one.at, { ...event, ...(one.who && { who: people.who(one.who) }) });
  };
  const now = (to: string | null, at = last): Told => ({ at: at.getTime(), to, who: undefined });

  const moves = toldOf(log, id).filter((one) => one.to !== null);
  if (moves.at(-1)?.to !== said.status) moves.push(now(said.status, moves.length === 0 ? first : last));
  for (const [n, one] of moves.entries())
    if (one.to !== null && one.to !== moves[n - 1]?.to)
      add('move', one, n, { what: n === 0 ? 'created' : 'moved', to: one.to });

  const users = toldOf(log, `${id}/assignee`);
  const assignee = said.assignee ?? null;
  if ((users.at(-1)?.to ?? null) !== assignee) users.push(now(assignee));
  for (const [n, one] of users.entries())
    add('assign', one, n, { what: 'assigned', to: one.to === null ? null : people.named(one.to) });

  for (const comment of comments) {
    const own = eventId(id, 'comment', comment.id);
    events.add(own, Date.parse(comment.at), commentFrom(id, comment, people, moveFor(own)));
  }
  const move = moveFor(eventId(id, 'files'));

  return {
    text: {
      type: said.type,
      name: said.name,
      about: said.about ?? null,
      requested_by: people.named(said.requested_by),
      epic: said.epic === undefined ? null : taskId(said.epic),
      branch: said.branch ?? null,
      pull_request: said.pull_request ?? null,
      mentions: (said.mentions ?? []).map(assetId),
      files: (said.files ?? []).map((file) => fileFrom(file, move)),
      properties: (said.properties ?? {}) as formats.Task['properties'],
    },
    events: events.inOrder(),
  };
}
