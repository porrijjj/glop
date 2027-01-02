/** Saves what somebody says about a record, whether it is a comment or answers one. */
import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Change } from '#backend/files/change.ts';
import { sentAs } from '#backend/files/drafts.ts';
import { commented, type Shows, showsSame } from '#backend/files/listed.ts';
import { NotSaved } from '#backend/files/write.ts';
import { hasComments } from '#backend/rules/comments.ts';
import { changeable, type Named } from './changeable.ts';
import { shownComment } from './shown-comment.ts';
import { signedBy, userIn } from './signed.ts';

type Commented = Parameters<typeof commented>[1];
type Answering = Pick<Commented, 'answers' | 'resolved'>;
type About = Pick<Commented, 'file'>;

export interface Said {
  readonly name: string;
  readonly text?: string | undefined;
  readonly files?: readonly string[] | undefined;
  readonly program?: string | undefined;
  readonly options?: readonly string[] | undefined;
  readonly for?: readonly string[] | undefined;
  readonly id?: string | undefined;
  /** What it was written as. */
  readonly draft?: string | undefined;
  /** The files that the page brought for that. */
  readonly added?: readonly string[] | undefined;
  readonly by?: string | undefined;
  readonly info?: Readonly<Record<string, string>> | undefined;
}

/** The ID of what is saved already, because somebody sent it twice. That of a draft says by itself which words and files it had. */
function sentBefore(
  { saved }: Named,
  id: string | undefined,
  { text, files, program, added, isDraft }: Pick<Said, 'text'> & Shows & { readonly isDraft: boolean },
  { answers, resolved, question }: Answering & Pick<Commented, 'question'>,
  all: Change,
): string | undefined {
  const before = saved.events.find((event) => event.id === id);
  if (!before) return undefined;
  const isSame =
    before.what === 'commented' &&
    before.text === text &&
    before.answers === answers &&
    before.resolved === resolved &&
    (isDraft || showsSame(saved, before, { files, program, added, question }, all));
  if (!isSame) throw new Refused(`ID ${id} is already in use`);
  return id;
}

/** Where each of these files is, for the comment that gets it. */
const unsentIn = ({ added }: Before, ids: readonly string[]): string[] =>
  ids.map((id) => {
    const place = added?.get(id);
    if (place === undefined)
      throw new NotSaved('An attached file is no longer available. Remove it and attach it again');
    return place;
  });

/** `about` says which file it is about, and refuses what can't be said. */
export function say(now: Before, takes: Said, all: Change, answering: Answering, about: (one: Named) => About) {
  const one = changeable(now, takes.name, hasComments);
  const { record, saved } = one;
  const { text, files, program, options, for: users = [], draft, added: ids } = takes;
  const question = options && {
    options,
    for: [...new Set(users.map((user) => userIn(now, user)))],
  };
  const isDraft = draft !== undefined && (text !== undefined || ids !== undefined);
  const wanted = isDraft ? sentAs({ id: draft, text: text ?? '', files: ids?.map((id) => ({ id })) }) : takes.id;
  const isThere = isDraft && saved.events.some((event) => event.id === wanted); // and then its files can be gone
  const added = ids && !isThere ? unsentIn(now, ids) : undefined;
  const who = signedBy(now, takes);
  const save = () => {
    const said = {
      what: 'commented',
      who,
      ...(text !== undefined && { text }),
      ...(question && { question }),
      ...about(one),
      ...answering,
    } as const;
    return commented(
      saved,
      {
        ...said,
        ...(files && { files, program }),
        ...(added && { added }),
        ...(wanted !== undefined && { id: wanted }),
      },
      all,
    );
  };
  const id =
    sentBefore(
      one,
      wanted,
      { text, files, program, added, isDraft },
      { ...answering, ...(question && { question }) },
      all,
    ) ?? save();
  const shown = shownComment(record.id, answering.answers ?? id, id);
  return shown;
}
