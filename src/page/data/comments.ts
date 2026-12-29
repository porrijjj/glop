/** Sends what somebody writes about a record. */
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { knownSpot, type Comment, type Question, type Reply, type Spot } from '#calls/shapes/activity.ts';
import type { CommentId, DraftId, RecordId } from '#calls/shapes/ids.ts';
import { useConnection, whyNot } from './connection.ts';
import { useDraft, useUnsent, useWritten } from './drafts.ts';
import { memory, useMemory } from './memory.ts';
import { useProject } from './project.ts';
import { useRecordLink } from './record-link.ts';
import type { Takes } from './router.ts';

/** The record link of a comment or a reply. */
export const useCommentLink = (record: RecordId, name: string | undefined, { id }: Pick<Reply, 'id'>) =>
  useRecordLink()(record, name, id);

/** Whether you wrote it. Glopper refuses to change what anybody else did. */
export function useIsYours() {
  const { you } = useProject();
  return ({ who }: Pick<Reply, 'who'>) => who !== undefined && 'user' in who && who.user === you.id;
}

export const replyTo = (record: RecordId, id: CommentId) => `reply/${record}/${id}`;
const editOf = (record: RecordId, id: CommentId) => `edit/${record}/${id}`;
const placesOf = (record: RecordId, { id, replies }: Comment) => [
  replyTo(record, id),
  ...[id, ...replies.map((one) => one.id)].map((one) => editOf(record, one)),
];

/** What somebody writes about this comment. Once nobody can send it, a box without words is nothing to keep. */
function useDraftOf(place: string, isLost = false) {
  const { text, files = [], write } = useDraft(place);
  return { text: isLost && (text ?? '').trim() === '' && files.length === 0 ? undefined : text, files, write };
}

/** Whether somebody still writes a reply to one of these comments, or changes something in it. */
export function useHasDraft(record: RecordId, comments: readonly Comment[]) {
  const written = useWritten(comments.flatMap((comment) => placesOf(record, comment)));
  return (comment: Comment) => placesOf(record, comment).some((place) => written.has(place));
}

/** Everything that is said is signed. */
function useSigned(record: RecordId) {
  const { id: project, you } = useProject();
  return { project, name: record, by: you.id };
}

/** Which draft it was, with the files that were added to it. */
interface From {
  draft: DraftId | undefined;
  added?: DraftId[];
}
/** Only files need no words. */
const inWords = (text: string) => (text === '' ? {} : { text });

/**
 * Says what was wrong when it could not be sent. `place` is where it is written, and nothing is left there once it is sent.
 * What is sent says which draft it is, so Glopper saves it only once, also when nobody heard of it the first time.
 */
function useSending(place: string) {
  const { refresh } = useConnection();
  const [failed, setFailed] = useState<{ why: string; id: DraftId | undefined }>();
  const unsent = useUnsent();
  const { id, ids = [id], failed: unkept } = useDraft(place);
  const isGoing = useRef(false); // known at once, while what is drawn hears of it a moment later
  const [sending, setSending] = useState(false);
  /** `isWriting` is whether it is what somebody wrote there. */
  const send = async (change: (from: From) => Promise<{ version: string }>, isWriting = true) => {
    if (isGoing.current) return false;
    isGoing.current = true;
    setSending(true);
    try {
      if (isWriting && !(await unsent.adding.arrived(place))) return false; // the box says why
      unsent.gather(place);
      const sent = unsent.get(place) ?? {};
      const added = sent.files?.map((file) => file.id) ?? [];
      const { version } = await change({ draft: sent.id, ...(added.length > 0 && { added }) });
      setFailed(undefined);
      await refresh(version); // so the words stay here until they are in the log
      if (isWriting) unsent.clear(place, sent);
      return true;
    } catch (error) {
      setFailed({ why: error instanceof Error ? whyNot(error) : String(error), id });
      return false;
    } finally {
      isGoing.current = false;
      setSending(false);
    }
  };
  // When its draft is gone, it was sent after all
  return { failed: failed && ids.some((one) => one === failed.id) ? failed.why : unkept, sending, send };
}

/** The file somebody comments on, as they see it, and where in it. */
interface About extends Pick<Exclude<Takes<'comment'>['on'], string | undefined>, 'path' | 'step' | 'mark'> {
  spot?: Spot;
}

/** Adds a comment on a record, or on a file of it. It gives back whether it was sent. */
export function useNewComment(record: RecordId, place: string) {
  const { ask } = useConnection();
  const signed = useSigned(record);
  const { mutateAsync } = useMutation(ask.comment.mutationOptions());
  const { send, ...sent } = useSending(place);
  const add = (text: string, about?: About) =>
    send((from) => {
      const said = { ...signed, ...from, ...inWords(text) };
      if (!about) return mutateAsync(said);
      const { spot, ...at } = about;
      const on = { ...at, ...(spot && { spot: knownSpot.parse(spot) }) };
      return mutateAsync({ ...said, on });
    });
  return { ...sent, add };
}

/**
 * The question that somebody answers with what they write here, as long as that box is open. Any browser window knows it
 * again, and elsewhere the same words are only a reply.
 */
function useOther(place: string) {
  const unsent = useUnsent();
  const { id, text } = useDraft(place);
  const [at, remember] = useMemory(memory.other, place);
  return {
    other: text !== undefined && at?.draft === id ? at?.question : undefined,
    /** Without one the words are only a reply. */
    answerWith: (question?: CommentId) => {
      const draft = question === undefined ? undefined : unsent.open(place);
      remember(question === undefined || draft === undefined ? undefined : { question, draft });
    },
  };
}

/** What somebody replies to a comment, as long as that is open. `asks` are the questions in it that they can answer that way. */
export function useReply(
  record: RecordId,
  { id: comment, deleted, resolved }: Pick<Comment, 'id' | 'deleted' | 'resolved'>,
  asks: readonly (Question | undefined)[],
) {
  const { ask } = useConnection();
  const place = replyTo(record, comment);
  const signed = useSigned(record);
  const { mutateAsync: add } = useMutation(ask.reply.mutationOptions());
  const { mutateAsync: answer } = useMutation(ask.answer.mutationOptions());
  const { write, text, files } = useDraftOf(place, deleted === true || resolved);
  const { other, answerWith } = useOther(place);
  // One that somebody resolved can be reopened, so what is written for it stays that
  const question = asks.find(
    (one) => one !== undefined && one.id === other && (one.stands !== 'closed' || (resolved && !deleted)),
  )?.id;
  /** What is written is an answer, also once nobody can send it any more. */
  const answers = question !== undefined || (deleted === true && other !== undefined);
  const { send, ...sent } = useSending(place);
  const reply = (words: string) =>
    send((from) =>
      question === undefined
        ? add({ ...signed, comment, ...from, ...inWords(words) })
        : answer({ ...signed, comment: question, option: 'other', ...from, ...inWords(words) }),
    );
  /** Opens the box, to answer that question with what is in it. */
  const start = (asked?: CommentId) => {
    if (text === undefined) write('');
    answerWith(asked);
  };
  /** Leaves what is in it as only a reply, if there is something. */
  const leave = () => {
    answerWith();
    if (text?.trim() === '' && files.length === 0) write();
  };
  return { ...sent, text, write, start, answers, other: question, answerWith, leave, reply };
}

/** Resolves a comment, or reopens it. What somebody writes there stays. */
export function useSettling(record: RecordId, { id: comment, resolved }: Pick<Comment, 'id' | 'resolved'>) {
  const { ask, refresh } = useConnection();
  const signed = { ...useSigned(record), comment };
  const { mutateAsync: resolve } = useMutation(ask.resolve.mutationOptions());
  const { mutateAsync: reopen } = useMutation(ask.reopen.mutationOptions());
  // One press lasts until the comment has changed
  const [isGoing, setGoing] = useState(false);
  const [failed, setFailed] = useState<string>();
  const [was, setWas] = useState(resolved);
  if (was !== resolved) {
    setWas(resolved);
    setGoing(false);
    setFailed(undefined);
  }
  const press = async () => {
    if (isGoing) return;
    setGoing(true);
    try {
      const { version } = await (resolved ? reopen : resolve)(signed);
      await refresh(version);
    } catch (error) {
      setGoing(false);
      setFailed(error instanceof Error ? whyNot(error) : String(error));
    }
  };
  return { failed, press };
}

/** For what one click saves. Another one does nothing until that is done. */
function useClicking() {
  const { refresh } = useConnection();
  const isGoing = useRef(false);
  const [failed, setFailed] = useState<string>();
  const save = async (change: () => Promise<{ version: string }>) => {
    if (isGoing.current) return;
    isGoing.current = true;
    try {
      const { version } = await change();
      setFailed(undefined);
      isGoing.current = false; // the next one can come while the page still follows this one
      await refresh(version);
    } catch (error) {
      isGoing.current = false;
      setFailed(error instanceof Error ? whyNot(error) : String(error));
    }
  };
  return { failed, save };
}

/** Chooses an option of a question, or takes that back without one. */
export function useAnswer(record: RecordId, comment: CommentId) {
  const { ask } = useConnection();
  const signed = { ...useSigned(record), comment };
  const { mutateAsync: answer } = useMutation(ask.answer.mutationOptions());
  const { mutateAsync: takeBack } = useMutation(ask.deleteAnswer.mutationOptions());
  const { failed, save } = useClicking();
  const press = (option?: string) =>
    save(() => (option === undefined ? takeBack(signed) : answer({ ...signed, option })));
  return { failed, press };
}

/** Puts an emoji on what somebody wrote, or takes back yours. */
export function useReacting(record: RecordId, comment: CommentId) {
  const { ask } = useConnection();
  const signed = { ...useSigned(record), comment };
  const { mutateAsync: react } = useMutation(ask.react.mutationOptions());
  const { mutateAsync: takeBack } = useMutation(ask.deleteReaction.mutationOptions());
  const { failed, save } = useClicking();
  const press = (emoji: string, isThere: boolean) => save(() => (isThere ? takeBack : react)({ ...signed, emoji }));
  return { failed, press };
}

/** Changes what you said yourself, or deletes it. */
export function useOwnComment(record: RecordId, { id: comment, deleted }: Reply) {
  const { ask } = useConnection();
  const signed = { ...useSigned(record), comment };
  const { mutateAsync: edit } = useMutation(ask.editComment.mutationOptions());
  const { mutateAsync: remove } = useMutation(ask.deleteComment.mutationOptions());
  const place = editOf(record, comment);
  const { text, write } = useDraftOf(place, deleted);
  const { send, ...sent } = useSending(place);
  return {
    ...sent,
    text,
    write,
    edit: (words: string) => send(({ draft }) => edit({ ...signed, draft, text: words })),
    remove: () => send(() => remove(signed), false),
  };
}
