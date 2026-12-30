/** What one click changes in a comment or a reply: an answer, an emoji, whether it is resolved, or that it is gone. */
import { z } from 'zod';
import type { Comment, Question, Reaction, Reply } from '#calls/shapes/activity.ts';
import { choiceId, type ChoiceId } from '#calls/shapes/ids.ts';
import { useConnection } from './connection.ts';
import type { OneLine } from './one-line.ts';
import { usePressed } from './pressed.ts';
import { useSigned } from './project.ts';

/** The record that somebody wrote about. */
type On = Pick<OneLine, 'record' | 'name'>;

/** For what one click changes in a comment or a reply. It is done once all that is on screen has it. */
function useSaved({ record, name }: On, { id: comment }: Pick<Reply, 'id'>) {
  const { client, refresh } = useConnection();
  const signed = { ...useSigned(record), comment };
  return {
    client,
    signed,
    its: (kind: string) => ({
      what: [kind, signed.project, record, comment],
      about: { project: signed.project, record, name, at: comment },
    }),
    saved: async (change: Promise<{ version: string }>) => refresh((await change).version),
  };
}

/** Resolves a comment, or reopens it. What somebody writes there stays. */
export function useSettling(on: On, comment: Pick<Comment, 'id' | 'resolved'>) {
  const { client, signed, its, saved } = useSaved(on, comment);
  const { ahead, press } = usePressed({
    form: z.boolean(),
    ...its('resolved'),
    lost: (resolves) => (resolves ? 'Comment could not be resolved' : 'Comment could not be reopened'),
    save: (resolves) => saved((resolves ? client.resolve : client.reopen).mutate(signed)),
  });
  const after = (all: readonly boolean[]) => all.at(-1) ?? comment.resolved;
  return { resolved: after(ahead), press: () => press((all) => !after(all)) };
}

/** Takes back what you said yourself. */
export function useDeleting(on: On, said: Pick<Reply, 'id' | 'deleted'>, kind: 'comment' | 'reply') {
  const { client, signed, its, saved } = useSaved(on, said);
  const { ahead, press } = usePressed({
    form: z.null(),
    ...its('deleted'),
    lost: () => LOST[kind],
    save: () => saved(client.deleteComment.mutate(signed)),
  });
  return { deleted: said.deleted === true || ahead.length > 0, remove: () => press(() => null) };
}
const LOST = { comment: 'Comment could not be deleted', reply: 'Reply could not be deleted' };

/** The same with you among them, or without you. */
function withYou<Of>(by: readonly Of[], you: Of, isThere: boolean): Of[] {
  if (isThere && by.includes(you)) return [...by];
  const others = by.filter((one) => one !== you);
  return isThere ? [...others, you] : others;
}

/** What is on its way for a question: the option you chose, or none once you take your answer back. */
const chosen = z.object({ option: z.string().exactOptional() });
type Chosen = z.infer<typeof chosen>;

/** Chooses an option of a question, or takes that back. What it says of all answers only follows once they are read again. */
export function useAnswer(on: On, question: Question) {
  const { client, signed, its, saved } = useSaved(on, question);
  const { by: you } = signed;
  const { ahead, press } = usePressed({
    form: chosen,
    lost: () => 'Your answer could not be updated',
    ...its('answer'),
    save: ({ option }) =>
      saved(option === undefined ? client.deleteAnswer.mutate(signed) : client.answer.mutate({ ...signed, option })),
  });
  const after = (all: readonly Chosen[]): Pick<Question, 'options' | 'other'> => {
    const last = all.at(-1);
    if (!last) return question;
    const options = question.options.map(({ text, by }) => ({ text, by: withYou(by, you, text === last.option) }));
    return { options, other: withYou(question.other, you, false) };
  };
  return {
    ...after(ahead),
    choose: (option: string) => press(() => ({ option })),
    /** Takes it back when it is yours. */
    toggle: (option: string) =>
      press((all) => {
        const isYours = after(all).options.some(({ text, by }) => text === option && by.includes(you));
        return isYours ? {} : { option };
      }),
    takeBack: () => press(() => ({})),
  };
}

/** An emoji that is on its way, or that you take back. */
const reacting = z.object({ emoji: z.string(), isThere: z.boolean() });
type Reacting = z.infer<typeof reacting>;

/** A new one comes last, and one that nobody has any more is gone. */
const withReaction =
  (you: ChoiceId) =>
  (all: readonly Reaction[], { emoji, isThere }: Reacting): readonly Reaction[] => {
    const known = all.some((one) => one.emoji === emoji) ? all : all.concat({ emoji, by: [] });
    return known
      .map((one) => (one.emoji === emoji ? { emoji, by: withYou(one.by, you, isThere) } : one))
      .filter(({ by }) => by.length > 0);
  };

/** Puts an emoji on what somebody wrote, or takes back yours. `isNew` hears of each that you put there. */
export function useReacting(on: On, said: Pick<Reply, 'id' | 'reactions'>, isNew: (emoji: string) => void) {
  const { client, signed, its, saved } = useSaved(on, said);
  const you = choiceId.parse(signed.by);
  const { ahead, press } = usePressed({
    form: reacting,
    lost: () => 'Your reaction could not be updated',
    ...its('reaction'),
    save: ({ emoji, isThere }) => saved((isThere ? client.react : client.deleteReaction).mutate({ ...signed, emoji })),
    replaces: (one, other) => one.emoji === other.emoji,
  });
  const after = (all: readonly Reacting[]) => all.reduce(withReaction(you), said.reactions ?? []);
  return {
    reactions: after(ahead),
    press: (emoji: string) =>
      press((all) => {
        const isThere = !after(all).some((one) => one.emoji === emoji && one.by.includes(you));
        if (isThere) isNew(emoji);
        return { emoji, isThere };
      }),
  };
}
