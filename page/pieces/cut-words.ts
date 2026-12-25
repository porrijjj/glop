/** Words cut short with "…" are there in full when somebody points at them, whatever draws them. */
import { useEffect } from 'react';

const isCut = (words: Element) =>
  words.scrollWidth > words.clientWidth && getComputedStyle(words).textOverflow === 'ellipsis';

/** The link of a card or a row lies over all of it, so what counts is what lies under the pointer there. */
const cutAt = (on: HTMLElement, x: number, y: number) =>
  document
    .elementsFromPoint(x, y)
    .find((words) => (on.contains(words) || on.offsetParent?.contains(words) === true) && isCut(words));

/** Once for the whole page. It is found out only while the pointer moves, so drawing does nothing for it. */
export function useCutWords() {
  useEffect(() => {
    let told: { on: HTMLElement; words: string } | undefined;
    const move = ({ target: on, buttons, clientX, clientY }: PointerEvent) => {
      if (buttons !== 0 || !(on instanceof HTMLElement)) return;
      const words = cutAt(on, clientX, clientY)?.textContent;
      if (told && (told.on !== on || told.words !== words)) {
        if (told.on.title === told.words) told.on.removeAttribute('title');
        told = undefined;
      }
      const said = on.closest<HTMLElement>('[title]')?.title ?? '';
      if (words === undefined || told || said.includes(words)) return;
      on.title = words;
      told = { on, words };
    };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, []);
}
