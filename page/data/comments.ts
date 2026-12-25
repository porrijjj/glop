/** Sends what somebody writes about a record. */
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { knownSpot, type Spot } from '#calls/shapes/activity.ts';
import { commentId, type CommentId, type RecordId } from '#calls/shapes/ids.ts';
import { useConnection } from './connection.ts';
import { useProject } from './project.ts';
import type { Takes } from './router.ts';

const LETTERS = '23456789bcdfghjkmnpqrstvwxz';
const newId = () =>
  commentId.parse(
    Array.from(crypto.getRandomValues(new Uint32Array(10)), (one) => LETTERS[one % LETTERS.length]).join(''),
  );

/** Everything that is said is signed, so somebody can only write once glop knows who they are. */
function useSigned(record: RecordId) {
  const { id: project, setup } = useProject();
  return { project, name: record, ...(setup.you !== null && { by: setup.you.id }) };
}

/**
 * Says what was wrong when it could not be sent. Sent again as it was, it has the ID it had, so glop saves it only once
 * also when only its answer was lost.
 */
function useSending() {
  const { refresh } = useConnection();
  const [failed, setFailed] = useState<string>();
  const last = useRef<{ what: string; id: CommentId }>(null);
  const isGoing = useRef(false); // known at once, while what is drawn hears of it a moment later
  const [sending, setSending] = useState(false);
  const send = async (what: string, change: (id: CommentId) => Promise<{ version: string }>) => {
    if (isGoing.current) return false;
    isGoing.current = true;
    setSending(true);
    if (last.current?.what !== what) last.current = { what, id: newId() };
    try {
      const { version } = await change(last.current.id);
      last.current = null;
      setFailed(undefined);
      refresh(version);
      return true;
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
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
export function useNewComment(record: RecordId) {
  const { ask } = useConnection();
  const signed = useSigned(record);
  const { mutateAsync } = useMutation(ask.comment.mutationOptions());
  const { send, ...sent } = useSending();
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
export function useAnswer(record: RecordId, comment: CommentId) {
  const { ask } = useConnection();
  const signed = { ...useSigned(record), comment };
  const { mutateAsync: reply } = useMutation(ask.reply.mutationOptions());
  const { mutateAsync: resolve } = useMutation(ask.resolve.mutationOptions());
  const { mutateAsync: reopen } = useMutation(ask.reopen.mutationOptions());
  const { send, ...sent } = useSending();
  const changes = { reply, resolve, reopen };
  const answer = (how: keyof typeof changes, text: string) =>
    send(JSON.stringify([how, text]), (id) => changes[how]({ ...signed, id, ...(text !== '' && { text }) }));
  return { ...sent, answer };
}
