/** What something says when somebody points at it, wherever it stands: its title, all of a date, or words that are cut short. */
import { useEffect } from 'react';
import { sayWhole } from './dates.ts';

const isCut = (words: Element) =>
  words.scrollWidth > words.clientWidth && getComputedStyle(words).textOverflow === 'ellipsis';

/** Without the letters in the picture of a user, which stand beside the name. */
const wordsOf = (one: Element): string =>
  Array.from(one.childNodes, (part) => {
    if (part instanceof SVGElement) return '';
    return part instanceof Element ? wordsOf(part) : part.textContent;
  }).join('');

interface Told {
  on: HTMLElement;
  /** What it had before. */
  had: string | null;
  says: string;
}

/** What it says by itself, without what it was told here. */
const titleOf = (one: Element, told: Told | undefined) => (told?.on === one ? told.had : one.getAttribute('title'));

function saysOf(one: Element, told: Told | undefined) {
  const title = titleOf(one, told) ?? undefined;
  if (isCut(one)) {
    const words = wordsOf(one);
    return title?.includes(words) === true ? title : words;
  }
  return title ?? (one instanceof HTMLTimeElement ? sayWhole(one.dateTime) : undefined);
}

/** The link of a card or a row lies over all of it, so what counts is what lies under the pointer there. */
function saysAt(on: HTMLElement, { clientX, clientY }: PointerEvent, told: Told | undefined) {
  for (const one of document.elementsFromPoint(clientX, clientY)) {
    if (!on.contains(one) && on.offsetParent?.contains(one) !== true) continue;
    const says = saysOf(one, told);
    if (says !== undefined && says !== '') return says;
  }
  return null;
}

/** Once for the whole page. It is found out only while the pointer moves, so drawing does nothing for it. */
export function useTitles() {
  useEffect(() => {
    let told: Told | undefined;
    const move = (event: PointerEvent) => {
      const { target: on, buttons } = event;
      if (buttons !== 0 || !(on instanceof HTMLElement)) return;
      const says = saysAt(on, event, told);
      if (told && (told.on !== on || told.says !== says)) {
        // Or somebody has given it another one since
        if (told.on.title === told.says) {
          if (told.had === null) told.on.removeAttribute('title');
          else told.on.title = told.had;
        }
        told = undefined;
      }
      if (says === null || told || on.closest<HTMLElement>('[title]')?.title === says) return;
      told = { on, had: on.getAttribute('title'), says };
      on.title = says;
    };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, []);
}
