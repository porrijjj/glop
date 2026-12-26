// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { madeUp } from '#page/made-up/answers.ts';
import { soon } from '#page/made-up/soon.ts';
import { start } from '#page/made-up/start.ts';
import { openPage } from './open.tsx';

/** A window with a task in a popup, beside whatever other windows there are. */
function openWindow(calls: string) {
  const page = document.createElement('div');
  document.body.append(page);
  onTestFinished(openPage(page, calls));
  const buttons = () => [...page.querySelectorAll('button')];
  const you = () => page.querySelector('header button')?.getAttribute('aria-label');
  const press = (name: string) =>
    soon(() => {
      const button = buttons().find(({ textContent }) => textContent === name);
      expect(button?.disabled).toBe(false);
      button?.click();
    });
  /** Opens your user, which happy-dom can't do itself. */
  const openYou = async () => {
    await soon(() => expect(you()).toBeDefined());
    const panel = page.querySelector<HTMLElement>('header [popover]');
    const toggle = (newState: string) => panel?.dispatchEvent(Object.assign(new Event('toggle'), { newState }));
    if (panel) panel.hidePopover = () => toggle('closed');
    toggle('open');
  };
  return { page, you, press, openYou, isOpen: () => page.querySelector('header form') !== null };
}

/** React only hears of a value that the browser itself has set. */
function write(box: Element | null, text: string) {
  const kind = box instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(kind.prototype, 'value')?.set?.call(box, text);
  box?.dispatchEvent(new Event('input', { bubbles: true }));
}

async function windows() {
  location.hash = '#/tasks/all?over=record/task-0';
  onTestFinished(() => {
    document.body.replaceChildren();
    sessionStorage.clear();
    dispatchEvent(new StorageEvent('storage')); // so the page lets go of what it held of it
  });
  const { answers } = madeUp(10);
  const comment = vi.spyOn(answers, 'comment');
  const { calls, end } = await start(answers);
  onTestFinished(end);
  return { here: openWindow(calls), other: openWindow(calls), comment };
}

test('your new name shows in every window', async () => {
  const { here, other } = await windows();
  await here.openYou();
  await soon(() => expect(here.isOpen()).toBe(true));
  const name = here.page.querySelector<HTMLInputElement>('header input:not([type])');
  expect(here.you()).toBe(`Your user, ${name?.value}`);
  write(name, ' Theodora ');
  await here.press('Save');
  await soon(() => expect([here.you(), other.you()]).toEqual(['Your user, Theodora', 'Your user, Theodora']));
  expect(here.isOpen()).toBe(false);
});

test('what was already written is sent by the user you switched to, also from another window', async () => {
  const { here, other, comment } = await windows();
  const box = () => other.page.querySelector('dialog textarea');
  await soon(() => expect(box()).not.toBeNull());
  write(box(), 'Hang it higher.');
  await here.openYou();
  await here.press('Existing user');
  here.page.querySelector<HTMLElement>('header [name="person"]')?.click();
  await here.press('Switch');
  await soon(() => expect([here.you(), other.you()]).toEqual(['Your user, Theo', 'Your user, Theo']));
  box()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await soon(() =>
    expect(comment).toHaveBeenCalledWith(expect.objectContaining({ by: 'theo', text: 'Hang it higher.' })),
  );
});
