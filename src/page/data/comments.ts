/** Sends what somebody writes about a record. */
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { knownSpot, type Comment, type Reply, type Spot } from '#calls/shapes/activity.ts';
import type { CommentId, DraftId, RecordId } from '#calls/shapes/ids.ts';
import { useConnection, whyNot } from './connection.ts';
import { useDraft, useWritten } from './drafts.ts';
import { newId } from './unsent.ts';
import { useProject } from './project.ts';
import type { Takes } from './router.ts';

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
  const { text, write } = useDraft(place);
  return { text: isLost && (text ?? '').trim() === '' ? undefined : text, write };
}

/** Whether somebody still writes an answer to one of these comments, or changes something in it. */
export function useHasDraft(record: RecordId, comments: readonly Comment[]) {
  const written = useWritten(comments.flatMap((comment) => placesOf(record, comment)));
  return (comment: Comment) => placesOf(record, comment).some((place) => written.has(place));
}

/** Everything that is said is signed. */
function useSigned(record: RecordId) {
  const { id: project, you } = useProject();
  return { project, name: record, by: you.id };
}

/**
 * Says what was wrong when it could not be sent. `place` is where it is written, and nothing is left there once it is sent.
 * What is sent says which draft it is, so Glopper saves it only once, also when nobody heard of it the first time.
 */
function useSending(place: string) {
  const { refresh } = useConnection();
  const [failed, setFailed] = useState<{ why: string; id: DraftId | undefined }>();
  const { id, text, gather, clear, failed: unkept } = useDraft(place);
  const isGoing = useRef(false); // known at once, while what is drawn hears of it a moment later
  const [sending, setSending] = useState(false);
  /** `isWriting` is whether it is what somebody wrote there. */
  const send = async (change: (draft?: DraftId) => Promise<{ version: string }>, isWriting = true) => {
    if (isGoing.current) return false;
    isGoing.current = true;
    setSending(true);
    gather();
    try {
      const { version } = await change(id);
      setFailed(undefined);
      if (isWriting) clear(text);
      refresh(version);
      return true;
    } catch (error) {
      setFailed({ why: error instanceof Error ? whyNot(error) : String(error), id });
      return false;
    } finally {
      isGoing.current = false;
      setSending(false);
    }
  };
  // Another draft means that this one was sent after all
  return { failed: failed?.id === id ? (failed?.why ?? unkept) : unkept, sending, send };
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
    send((draft) => {
      if (!about) return mutateAsync({ ...signed, draft, text });
      const { spot, ...at } = about;
      const on = { ...at, ...(spot && { spot: knownSpot.parse(spot) }) };
      return mutateAsync({ ...signed, draft, text, on });
    });
  return { ...sent, add };
}

/** What somebody answers a comment with, as long as that is open. */
export function useAnswer(
  record: RecordId,
  { id: comment, deleted, resolved }: Pick<Comment, 'id' | 'deleted' | 'resolved'>,
) {
  const { ask } = useConnection();
  const place = replyTo(record, comment);
  const signed = { ...useSigned(record), comment };
  const { mutateAsync } = useMutation(ask.reply.mutationOptions());
  const { write, text } = useDraftOf(place, deleted === true || resolved);
  const { send, ...sent } = useSending(place);
  const reply = (words: string) => send((draft) => mutateAsync({ ...signed, draft, text: words }));
  return { ...sent, text, write, reply };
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
      refresh(version);
    } catch (error) {
      setGoing(false);
      setFailed(error instanceof Error ? whyNot(error) : String(error));
    }
  };
  return { failed, press };
}

/**
 * Answers a comment with one of the replies it offers. Nothing else can be sent from there after that. It always has the same
 * ID there, so pressing again after nobody heard whether it was saved saves it only once.
 */
export function useReplyButtons(record: RecordId, comment: CommentId) {
  const { ask, refresh } = useConnection();
  const signed = useSigned(record);
  const { mutateAsync: reply } = useMutation(ask.reply.mutationOptions());
  const [draft] = useState(newId);
  const isGoing = useRef(false);
  const [failed, setFailed] = useState<string>();
  const press = async (text: string) => {
    if (isGoing.current) return;
    isGoing.current = true;
    try {
      const { version } = await reply({ ...signed, comment, draft, text });
      refresh(version);
    } catch (error) {
      isGoing.current = false;
      setFailed(error instanceof Error ? whyNot(error) : String(error));
    }
  };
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
    edit: (words: string) => send((draft) => edit({ ...signed, draft, text: words })),
    remove: () => send(() => remove(signed), false),
  };
}
