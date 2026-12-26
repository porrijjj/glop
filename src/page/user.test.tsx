// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { does, EXAMPLE, glopWith } from '#page/testing/glop.ts';
import { soon } from '#page/testing/soon.ts';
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
  location.hash = `#/tasks/all?over=record/${EXAMPLE.lanterns}`;
  onTestFinished(() => {
    document.body.replaceChildren();
    sessionStorage.clear();
    dispatchEvent(new StorageEvent('storage')); // so the page lets go of what it held of it
  });
  const glop = await glopWith();
  onTestFinished(glop.close);
  const comment = vi.spyOn(does, 'comment');
  onTestFinished(() => comment.mockRestore());
  const { calls, end } = await glop.start();
  onTestFinished(end);
  return { here: openWindow(calls), other: openWindow(calls), comment };
}

test('your new name shows in every window', async () => {
  const { here, other } = await windows();
  await here.openYou();
  await soon(() => expect(here.isOpen()).toBe(true));
  const name = here.page.querySelector<HTMLInputElement>('header input:not([type])');
  expect(here.you()).toBe(`User, ${name?.value}`);
  write(name, ' Theodora ');
  await here.press('Save');
  await soon(() => expect([here.you(), other.you()]).toEqual(['User, Theodora', 'User, Theodora']));
  expect(here.isOpen()).toBe(false);
});

test('what was already written is sent by the user you switched to, also from another window', async () => {
  const { here, other, comment } = await windows();
  const box = () => other.page.querySelector('dialog textarea');
  await soon(() => expect(box()).not.toBeNull());
  write(box(), 'Hang it higher.');
  await here.openYou();
  await here.press('Switch user');
  here.page.querySelector<HTMLElement>('header [name="person"]')?.click();
  await here.press('Switch');
  await soon(() => expect([here.you(), other.you()]).toEqual(['User, Iris', 'User, Iris']));
  box()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await soon(() =>
    expect(comment).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ by: EXAMPLE.iris, text: 'Hang it higher.' }),
    ),
  );
});
