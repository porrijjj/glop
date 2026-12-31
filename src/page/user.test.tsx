// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { EXAMPLE, glopperWith } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

// The box with looks is for a real browser
vi.mock('#page/pieces/editor/open.ts', () => Promise.reject(new Error('not here')));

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
  });
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const { calls, end } = await glopper.start();
  onTestFinished(end);
  return { here: openWindow(calls), other: openWindow(calls) };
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
  await soon(() => expect(here.isOpen()).toBe(false)); // once the project has it too
});

/** Becomes the other user in this window. */
async function become({ page, press, openYou }: ReturnType<typeof openWindow>) {
  await openYou();
  await press('Switch user');
  page.querySelector<HTMLElement>('header [name="person"]')?.click();
  await press('Switch');
}

test('what is written and not sent is in every window of whoever writes it, and nobody else sees it', async () => {
  const { here, other } = await windows();
  const words = () =>
    [here, other].map(({ page }) => page.querySelector<HTMLTextAreaElement>('dialog textarea')?.value);
  await soon(() => expect(words()).toEqual(['', '']));
  write(other.page.querySelector('dialog textarea'), 'Hang it higher.');
  await soon(() => expect(words()).toEqual(['Hang it higher.', 'Hang it higher.']));
  await become(here);
  await soon(() => expect([here.you(), other.you(), ...words()]).toEqual(['User, Iris', 'User, Iris', '', '']));
  await become(here);
  await soon(() => expect(words()).toEqual(['Hang it higher.', 'Hang it higher.']));
});

test('a list of your own work is that of whoever you are now, in every window', async () => {
  sessionStorage.setItem(
    'glopper:saltport:filters:tasks/all',
    '{"filters":{"assignee":["me"],"status":["to-do"]},"not":{}}',
  );
  dispatchEvent(new StorageEvent('storage')); // or the page would go on with what it read before
  onTestFinished(() => sessionStorage.clear());
  const { here, other } = await windows();
  const counts = () => [here, other].map(({ page }) => /\d+ of \d+ tasks/u.exec(page.textContent)?.[0]);
  await soon(() => expect(counts()).toEqual(['2 of 17 tasks', '2 of 17 tasks']));
  await become(here);
  await soon(() => expect(counts()).toEqual(['0 of 17 tasks', '0 of 17 tasks']));
});
