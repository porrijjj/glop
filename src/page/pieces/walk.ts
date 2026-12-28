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
  const rows = rowsOf(menu);
  const isTyping = target instanceof HTMLInputElement;
  const to = nextOf({ key, at: rows.findIndex((row) => row === target), isTyping, rows });
  if (to) to.focus();
  else if (key === 'ArrowLeft' && !isTyping && menu.parentElement?.closest('[popover]')) menu.hidePopover();
  else return false;
  return true;
}

interface Step {
  key: string;
  at: number;
  isTyping: boolean;
  rows: readonly HTMLElement[];
}

function nextOf({ key, at, isTyping, rows }: Step): HTMLElement | null | undefined {
  if (key === 'ArrowDown') return rows[(at + 1) % rows.length];
  if (key === 'ArrowUp') return (at === 0 ? fieldAbove(rows[0]) : null) ?? rows.at(Math.max(at, 0) - 1);
  if (isTyping) return undefined;
  if (key === 'Home') return rows[0];
  if (key === 'End') return rows.at(-1);
  if (key.length !== 1 || key === ' ') return undefined;
  const letter = key.toLowerCase();
  return [...rows.slice(at + 1), ...rows].find((row) => nameOf(row).startsWith(letter));
}

const fieldAbove = (row: HTMLElement | undefined) => row?.parentElement && fieldOf(row.parentElement);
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
