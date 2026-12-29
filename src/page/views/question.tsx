/** A question with its options. A click on one puts your picture on it, and Other also needs words, which are a reply. */
import type { Question as Asks } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useAnswer } from '#page/data/clicks.ts';
import { useProject } from '#page/data/project.ts';
import type { Answering } from '#page/pieces/comment.tsx';
import { Question } from '#page/pieces/question.tsx';
import { calledIn, nameOf, type Shown } from './facts.tsx';

/** What the box for a reply has to do with a question. */
interface OtherProps {
  /** The one that somebody answers in it now. */
  other: Asks['id'] | undefined;
  /** Opens it for one. */
  start: (question: Asks['id']) => void;
  /** Leaves what is in it as only a reply. */
  leave: () => void;
}

interface Props extends OtherProps, Pick<Answering, 'opening' | 'box'> {
  shown: Shown;
  record: RecordId;
  question: Asks;
  /** Whether the comment it stands under is, or is about to be. */
  resolved: boolean;
}

export function Asked({ shown, record, question, resolved, other, start, leave, opening, box }: Props) {
  const { id, stands, says, missing } = question;
  const isOpen = stands !== 'closed' && !resolved;
  const { you } = useProject();
  const { options, other: others, choose, toggle, takeBack } = useAnswer(calledIn(shown, record), question);
  const named = (users: readonly RecordId[]) =>
    users.toSorted((a, b) => Number(b === you.id) - Number(a === you.id)).map((user) => nameOf(shown, user));
  const isWriting = other === id;
  const offers = options.map(({ text, by }) => {
    const on = by.includes(you.id) && !isWriting; // only one is ever highlighted
    const onPress = () => {
      if (!isWriting) {
        toggle(text);
        return;
      }
      leave();
      choose(text);
    };
    return { text, by: named(by), on, onPress };
  });
  const isOther = others.includes(you.id);
  const write = () => {
    opening();
    start(id);
  };
  const something = {
    by: named(others),
    on: isOther || isWriting,
    onPress: isOther ? takeBack : write,
  };
  const waits = isOpen ? says : 'Unanswered';
  return (
    <Question
      options={offers}
      other={something}
      box={isWriting && box}
      open={isOpen}
      {...(missing.length > 0 && { others: { name: waits, who: named(missing) } })}
    />
  );
}
