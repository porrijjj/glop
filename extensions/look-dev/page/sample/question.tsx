/** A question in the examples. Iris answers it, and the answer is gone with the tab. */
import { type Answering, nameOf, Question, useShown } from '#page/for-pieces.ts';
import { names } from './records.ts';

export interface Asks {
  /** Each with whoever has chosen it. */
  options: Readonly<Record<string, readonly string[]>>;
  /** Whoever has not answered, besides Iris. */
  missing: readonly string[];
}

const YOU = 'iris';
/** No option can be called that. */
export const OTHER = 'Other';

interface Props extends Asks, Pick<Answering, 'opening' | 'box'> {
  open: boolean;
  chosen: string | undefined;
  choose: (option?: string) => void;
  /** Opens the box for something else. */
  onOther: () => void;
}

export function Asked({ options, missing, open, chosen, choose, onOther, opening, box }: Props) {
  const shown = useShown()(names);
  const named = (users: readonly string[]) => users.map((user) => nameOf(shown, user));
  const option = (text: string, by: readonly string[] = []) => ({
    text,
    by: named(chosen === text ? [YOU, ...by] : by),
    on: chosen === text,
    onPress: () => choose(chosen === text ? undefined : text),
  });
  const something = option(OTHER);
  const write = () => {
    opening();
    onOther();
  };
  const others = chosen === undefined ? [YOU, ...missing] : missing;
  return (
    <Question
      options={Object.entries(options).map(([text, by]) => option(text, by))}
      other={{ ...something, on: something.on || Boolean(box), onPress: something.on ? something.onPress : write }}
      box={box}
      open={open}
      {...(others.length > 0 && { others: { name: open ? 'Awaiting' : 'Unanswered', who: named(others) } })}
    />
  );
}
