/** Sends what somebody writes about a record. */
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { knownSpot, type Reply, type Spot } from '#calls/shapes/activity.ts';
import { commentId, type CommentId, type RecordId } from '#calls/shapes/ids.ts';
import { useConnection, whyNot } from './connection.ts';
import { memory, useMemory } from './memory.ts';
import { useProject } from './project.ts';
import type { Takes } from './router.ts';

const LETTERS = '23456789bcdfghjkmnpqrstvwxz';
const newId = () =>
  commentId.parse(
    Array.from(crypto.getRandomValues(new Uint32Array(10)), (one) => LETTERS[one % LETTERS.length]).join(''),
  );

/** Whether you wrote it. glop refuses to change what anybody else did. */
export function useIsYours() {
  const { you } = useProject();
  return ({ who }: Pick<Reply, 'who'>) => who !== undefined && 'user' in who && who.user === you.id;
}

/** Everything that is said is signed. */
function useSigned(record: RecordId) {
  const { id: project, you } = useProject();
  return { project, name: record, by: you.id };
}

/** Says what was wrong when it could not be sent. `place` is where the page remembers what somebody writes there. */
function useSending(place: string) {
  const { refresh } = useConnection();
  const [failed, setFailed] = useState<string>();
  const [last, keep] = useMemory(memory.sent, place);
  const isGoing = useRef(false); // known at once, while what is drawn hears of it a moment later
  const [sending, setSending] = useState(false);
  /** `what` tells whether it is the same again. Without it nobody wrote anything, and glop refuses the second one itself. */
  const send = async (what: string | undefined, change: (id: CommentId) => Promise<{ version: string }>) => {
    if (isGoing.current) return false;
    isGoing.current = true;
    setSending(true);
    const id = last && last.what === what ? last.id : newId();
    if (what !== undefined) keep({ what, id });
    try {
      const { version } = await change(id);
      keep();
      setFailed(undefined);
      refresh(version);
      return true;
    } catch (error) {
      setFailed(error instanceof Error ? whyNot(error) : String(error));
      return false;
    } finally {
      isGoing.current = false;
      setSending(false);
    }
  };
  return { failed, sending, send };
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
    send(JSON.stringify([text, about]), (id) => {
      if (!about) return mutateAsync({ ...signed, id, text });
      const { spot, ...at } = about;
      const on = { ...at, ...(spot && { spot: knownSpot.parse(spot) }) };
      return mutateAsync({ ...signed, id, text, on });
    });
  return { ...sent, add };
}

/** What somebody answers a comment with. */
export function useAnswer(record: RecordId, comment: CommentId, place: string) {
  const { ask } = useConnection();
  const signed = { ...useSigned(record), comment };
  const { mutateAsync: reply } = useMutation(ask.reply.mutationOptions());
  const { mutateAsync: resolve } = useMutation(ask.resolve.mutationOptions());
  const { mutateAsync: reopen } = useMutation(ask.reopen.mutationOptions());
  const { send, ...sent } = useSending(place);
  const changes = { reply, resolve, reopen };
  const answer = (how: keyof typeof changes, text: string) =>
    send(text === '' ? undefined : JSON.stringify([how, text]), (id) =>
      changes[how]({ ...signed, id, ...(text !== '' && { text }) }),
    );
  return { ...sent, answer };
}

/** Changes what you said yourself, or deletes it. */
export function useOwnComment(record: RecordId, comment: CommentId, place: string) {
  const { ask } = useConnection();
  const signed = { ...useSigned(record), comment };
  const { mutateAsync: edit } = useMutation(ask.editComment.mutationOptions());
  const { mutateAsync: remove } = useMutation(ask.deleteComment.mutationOptions());
  const { send, ...sent } = useSending(place);
  return {
    ...sent,
    edit: (text: string) => send(undefined, () => edit({ ...signed, text })),
    remove: () => send(undefined, () => remove(signed)),
  };
}
