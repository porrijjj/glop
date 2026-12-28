/** A question with its options. A click on one puts your picture on it, and Other also needs words, which are a reply. */
import type { Question as Asks } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useAnswer } from '#page/data/comments.ts';
import { useProject } from '#page/data/project.ts';
import type { Answering } from '#page/pieces/comment.tsx';
import { Question } from '#page/pieces/question.tsx';
import { nameOf, type Shown } from './facts.tsx';
import { namedIn } from './named.ts';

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
}

export function Asked({ shown, record, question, other, start, leave, opening, box }: Props) {
  const { id, stands, missing, options, other: others } = question;
  const isOpen = stands !== 'closed';
  const { you } = useProject();
  const { press, failed } = useAnswer(record, id);
  const named = (users: readonly RecordId[]) =>
    users.toSorted((a, b) => Number(b === you.id) - Number(a === you.id)).map((user) => nameOf(shown, user));
  const isWriting = other === id;
  const offers = options.map(({ text, by }) => {
    const on = by.includes(you.id) && !isWriting; // only one is ever highlighted
    const onPress = () => {
      if (isWriting) leave();
      void press(on ? undefined : text);
    };
    return { text, by: named(by), on, onPress };
  });
  const isOther = others.includes(you.id);
  const something = {
    by: named(others),
    on: isOther || isWriting,
    onPress: () => {
      if (isOther) void press();
      else {
        opening();
        start(id);
      }
    },
  };
  const property = shown.byId.properties.get('question');
  const waits = isOpen ? property && namedIn(shown.byId, shown.names, property, stands).name : 'Unanswered';
  return (
    <Question
      options={offers}
      other={something}
      box={isWriting && box}
      open={isOpen}
      {...(waits !== undefined && missing.length > 0 && { others: { name: waits, who: named(missing) } })}
      failed={failed}
    />
  );
}
