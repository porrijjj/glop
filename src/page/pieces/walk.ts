/** How the keyboard goes through a menu: the arrows, letters, Home and End, and Tab to leave all of them. */
import type { KeyboardEvent } from 'react';

/** The keys that open the menu of a button. */
export const openBy =
  (...keys: readonly string[]) =>
  (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation(); // or the menu this row is in would walk on
    const { currentTarget: button } = event;
    if (button.popoverTargetElement?.matches(':popover-open') === false) button.click();
  };

const fieldOf = (menu: Element) => menu.querySelector<HTMLInputElement>(':scope > div input');
/** What stands above the rows: the switch that turns the menu around, at the way it stands, and the field. */
const aboveIn = (menu: Element) => [
  ...menu.querySelectorAll<HTMLElement>(':scope > div :is([aria-pressed=true], input)'),
];
const rowsOf = (menu: Element) =>
  [...menu.querySelectorAll<HTMLElement>(':scope > :is(button, a)')].filter(
    (row) => !row.classList.contains('invisible'),
  );

/** Gives what opened a menu the focus again. A browser does that only for what is in nothing that opened. */
export function giveBack(menu: Element) {
  const { activeElement } = document;
  if (activeElement !== document.body && !menu.contains(activeElement)) return;
  document.querySelector<HTMLElement>(`[popovertarget="${menu.id}"]`)?.focus();
}

/** The field when there is one, then what is chosen, then the first. */
export const start = (menu: Element) =>
  (fieldOf(menu) ?? menu.querySelector<HTMLElement>(':scope > [aria-checked=true]') ?? rowsOf(menu)[0])?.focus();

export function walk(event: KeyboardEvent<HTMLElement>) {
  if (event.ctrlKey || event.metaKey || event.altKey) return; // that is for the browser
  event.stopPropagation(); // so the menu around this one stays where it is
  if (event.key === 'Tab') closeAll(event.currentTarget);
  else if (goTo(event)) event.preventDefault();
}

function goTo({ key, currentTarget: menu, target }: KeyboardEvent<HTMLElement>): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const isTyping = target instanceof HTMLInputElement;
  const sides = target.closest('fieldset');
  const from = sides?.querySelector<HTMLElement>('[aria-pressed=true]') ?? target;
  const side = sides && besideOf(target)[key];
  const to =
    side instanceof HTMLElement ? side : nextOf({ key, from, isTyping, above: aboveIn(menu), rows: rowsOf(menu) });
  if (to) to.focus();
  else if (key === 'ArrowLeft' && !isTyping && menu.parentElement?.closest('[popover]')) menu.hidePopover();
  else return false;
  return true;
}

/** The other way of a switch. */
const besideOf = (button: Element): Record<string, Element | null> => ({
  ArrowLeft: button.previousElementSibling,
  ArrowRight: button.nextElementSibling,
});

interface Step {
  key: string;
  from: HTMLElement;
  isTyping: boolean;
  above: readonly HTMLElement[];
  rows: readonly HTMLElement[];
}

function nextOf({ key, from, isTyping, above, rows }: Step): HTMLElement | undefined {
  const all = [...above, ...rows];
  const at = all.indexOf(from);
  if (key === 'ArrowDown') return all[at + 1] ?? rows[0];
  if (key === 'ArrowUp') return all[at - 1] ?? rows.at(-1);
  if (isTyping) return undefined;
  if (key === 'Home') return rows[0];
  if (key === 'End') return rows.at(-1);
  if (key.length !== 1 || key === ' ') return undefined;
  const letter = key.toLowerCase();
  return [...rows.slice(rows.indexOf(from) + 1), ...rows].find((row) => nameOf(row).startsWith(letter));
}

const nameOf = (row: HTMLElement) => row.textContent.trim().toLowerCase();

/** Going on with Tab leaves all of them. */
function closeAll(menu: HTMLElement) {
  for (
    let open: HTMLElement | null | undefined = menu;
    open;
    open = open.parentElement?.closest<HTMLElement>('[popover]')
  )
    open.hidePopover();
}
