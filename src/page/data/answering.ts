/**
 * Answers in a list where every comment and every reply is an event of its own. The words are the same wherever somebody
 * answers that comment, and in such a list their box stands under one event: where it was opened, or else the newest.
 */
import { useSyncExternalStore } from 'react';
import type { Event } from '#calls/shapes/activity.ts';
import { replyTo, useAnswer } from './comments.ts';
import { useUnsent } from './drafts.ts';
import { memory, useMemory, type Held } from './memory.ts';
import type { Unsent } from './unsent.ts';

type Answering = Held<typeof memory.answering>;
const NONE: Answering = {};

/** Those whose box is still open. */
const openIn = (all: Answering, unsent: Unsent) =>
  Object.entries(all).filter(([place, { draft }]) => {
    const { id, text } = unsent.get(place) ?? {};
    return text !== undefined && id === draft;
  });

/** The events of a list that stay while somebody writes under them. None is nothing, so it is the same question then. */
export function useKept(list: string): string[] | undefined {
  const unsent = useUnsent();
  const [all = NONE] = useMemory(memory.answering, list);
  // As one text, so it is the same until something changes
  const kept = useSyncExternalStore(unsent.listen, () =>
    openIn(all, unsent)
      .map(([, { event }]) => event)
      .join('\n'),
  );
  return kept === '' ? undefined : kept.split('\n');
}

export function useAnswerUnder(list: string, { id: event, record }: Event, thread: NonNullable<Event['thread']>) {
  const { comment, deleted, resolved, newest } = thread;
  const unsent = useUnsent();
  const [all = NONE, remember] = useMemory(memory.answering, list);
  const { text, write, ...answer } = useAnswer(record, { id: comment, resolved, ...(deleted && { deleted }) });
  const place = replyTo(record, comment);
  const open = Object.fromEntries(openIn(all, unsent));
  const at = open[place]?.event;
  const isHere = (at ?? newest) === event;
  const change = (words?: string) => {
    if (words !== undefined && at !== event) {
      const draft = unsent.open(place);
      if (draft !== undefined) remember({ ...open, [place]: { event, draft } });
    }
    if (isHere || words !== '') write(words); // the box only moves here, with what is in it
  };
  return { ...answer, text: isHere ? text : undefined, write: change };
}
