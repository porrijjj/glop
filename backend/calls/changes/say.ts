/** Saves what somebody says about a record, whether it is a comment or answers one. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { eventNamed } from '#backend/cache/stored.ts';
import { commentOf } from '#backend/calls/shown/event.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import type { Change } from '#backend/files/change.ts';
import type { TaskEvent } from '#backend/files/events.ts';
import { listed } from '#backend/files/listed.ts';
import { type Commentable, commentable } from './commentable.ts';
import { signedBy } from './signed.ts';

type Commented = Extract<TaskEvent, { what: 'commented' }>;
type Answering = Pick<Commented, 'answers' | 'resolved'>;
type About = Pick<Commented, 'file'>;

export interface Said {
  readonly name: string;
  readonly text?: string | undefined;
  readonly files?: readonly string[] | undefined;
  readonly id?: string | undefined;
  readonly by?: string | undefined;
  readonly info?: Readonly<Record<string, string>> | undefined;
}

/** The ID of what is saved already, because somebody sent it twice. */
function sentBefore({ saved }: Commentable, { id, text }: Said, { answers, resolved }: Answering): string | undefined {
  const before = saved.events.find((event) => event.id === id);
  if (!before) return undefined;
  const isSame =
    before.what === 'commented' && before.text === text && before.answers === answers && before.resolved === resolved;
  if (!isSame) throw new Refused(`Something else already has the ID ${id}`);
  return id;
}

/** The comment with all its replies, once it is saved. */
const shown = (record: string, id: string) => (after: Now) => {
  const found = eventNamed(after.db, record, id);
  const comment = found && commentOf(after, found, new Mentioned(after));
  if (!comment) throw new Refused('The comment was saved, but somebody removed it right after that');
  return { version: after.version, comment };
};

/** `about` says which file it is about, and refuses what can't be said. */
export function say(now: Now, takes: Said, all: Change, answering: Answering, about: (one: Commentable) => About) {
  const one = commentable(now, takes.name);
  const { record, saved } = one;
  const { text, files } = takes;
  const who = signedBy(now, takes);
  const save = () => {
    const said: Commented = {
      what: 'commented',
      who,
      ...(text !== undefined && { text }),
      ...about(one),
      ...(files && { files: files.map((path) => listed(saved, path, all)) }),
      ...answering,
    };
    return all.happened('parts' in saved ? 'assets' : 'tasks', saved.place, said, takes.id);
  };
  const id = sentBefore(one, takes, answering) ?? save();
  return shown(record.id, answering.answers ?? id);
}
