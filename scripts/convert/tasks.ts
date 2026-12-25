/** Converts a task or an epic. */
import type { TaskEvent } from '#backend/files/events.ts';
import type * as formats from '#backend/files/formats.ts';
import type { Happened } from '#backend/files/read.ts';
import { fileFrom, type Move, taskComment } from './comment.ts';
import { assetId, eventId, type People, taskId } from './names.ts';
import type { OldRecord, OldTask } from './old.ts';
import { Timeline, type Told, toldOf } from './timeline.ts';

const textFrom = (said: OldTask, people: People, move: Move): formats.Task => ({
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
});

export function convertTask(
  id: string,
  { said, first, last, comments, log }: OldRecord<OldTask>,
  people: People,
  /** `file` is the one that says so, when it isn't that of the task itself. */
  moveFor: (id: string, file?: string) => Move,
): { text: formats.Task; events: Happened<TaskEvent>[] } {
  const events = new Timeline<TaskEvent>();
  const add = (kind: string, one: Told, n: number, event: TaskEvent) => {
    events.add(eventId(id, kind, String(n)), one.at, { ...event, ...(one.who && { who: people.who(one.who) }) });
  };
  const now = (to: string | null, at = last): Told => ({ at: at.getTime(), to, who: undefined, isOlder: false });

  const moves = toldOf(log, id).filter((one) => one.to !== null);
  if (moves.at(-1)?.to !== said.status) moves.push(now(said.status, moves.length === 0 ? first : last));
  for (const [n, one] of moves.entries()) {
    if (one.to === null || one.to === moves[n - 1]?.to) continue;
    const at = one.isOlder ? first.getTime() : one.at;
    add('move', { ...one, at }, n, { what: n === 0 ? 'created' : 'moved', to: one.to });
  }

  const users = toldOf(log, `${id}/assignee`);
  const assignee = said.assignee ?? null;
  if ((users.at(-1)?.to ?? null) !== assignee) users.push(now(assignee));
  for (const [n, one] of users.entries())
    add('assign', one, n, { what: 'assigned', to: one.to === null ? null : people.named(one.to) });

  for (const comment of comments) {
    const own = eventId(id, 'comment', comment.id);
    const file = `comments/${id}/${comment.id}.json`;
    events.add(
      own,
      Date.parse(comment.at),
      taskComment(file, id, comment, people, () => moveFor(own, file)),
    );
  }
  return { text: textFrom(said, people, moveFor(eventId(id, 'files'))), events: events.inOrder() };
}
