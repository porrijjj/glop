/**
 * Every button stands on this. One that has to wait looks pressed at once, and when that takes a moment a ring turns in the
 * place of what it says until it is done. Its words are still there for a screen reader, and `aria-busy` says that it waits.
 */
import { useRef, useState, type ComponentProps, type MouseEvent } from 'react';
import { useMoment } from './skeleton.tsx';

/** What somebody does with a button. Whatever has to wait gives back a promise, so the button can say so. */
export type Does<Given extends unknown[] = []> = (...given: Given) => void | Promise<unknown>;

/** Whether something is on its way, and what follows the last thing somebody did until that is done. */
export function useGoing() {
  const [isGoing, setGoing] = useState(false);
  const last = useRef<Promise<unknown>>(null);
  const follow = (done: void | Promise<unknown>) => {
    if (!(done instanceof Promise)) return;
    last.current = done;
    setGoing(true);
    void done.finally(() => {
      if (last.current === done) setGoing(false);
    });
  };
  return { isGoing, follow };
}

/**
 * What a button or a link gets that does something. `going` is whether that is on its way already, also when something else
 * than a press began it, such as Enter. Another press does nothing until it is done.
 */
export function usePress<Given extends unknown[]>(does: Does<Given> | undefined, going = false) {
  const { isGoing, follow } = useGoing();
  const isBusy = going || isGoing;
  const isSlow = useMoment(isBusy);
  const press = (...given: Given) => {
    if (!isBusy) follow(does?.(...given));
  };
  return { press, looks: { 'aria-busy': isBusy || undefined, 'data-slow': isSlow || undefined } };
}

interface Props extends Omit<ComponentProps<'button'>, 'type' | 'onClick' | 'aria-busy'> {
  onClick?: Does<[MouseEvent<HTMLButtonElement>]> | undefined;
  going?: boolean;
}

/** A button without a look of its own. */
export function Press({ onClick, going, ...rest }: Props) {
  const { press, looks } = usePress(onClick, going);
  return <button {...rest} {...looks} type="button" onClick={press} />;
}
