// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { madeUp } from '#page/made-up/answers.ts';
import { start } from '#page/made-up/start.ts';
import { openPage } from './open.tsx';

const ends: (() => void)[] = [];
let calls = '';
beforeEach(async () => {
  const server = await start(madeUp(100).answers);
  ({ calls } = server);
  ends.push(server.end);
});
afterEach(() => {
  for (const end of ends.splice(0).toReversed()) end();
  sessionStorage.clear();
  readAgain();
});

/** Lets go of what is held of the storage, as when the page is loaded or another window has changed it. */
const readAgain = () => dispatchEvent(new StorageEvent('storage'));

/** Loads the page at this address. Gives back how to close it. */
function open(address: string) {
  location.hash = address;
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  const close = openPage(page, calls);
  ends.push(close);
  return close;
}

const main = () => document.querySelector('main .keeps-place');
const layer = () =>
  [...document.querySelectorAll<HTMLElement>('dialog > div')].find((one) => one.style.display !== 'none');
const popup = (name: string) => vi.waitFor(() => expect(layer()?.querySelector('h2')?.textContent).toBe(name));

test('the way back and forward leads through the popups, and each is as it was left', async () => {
  open('#/tasks/all?over=record/task-0');
  await popup('Draw the harbor 1');
  const first = layer()?.querySelector('.keeps-place');
  first?.scrollTo(0, 70);
  location.hash = '#/tasks/all?over=record/task-0&over=record/task-1';
  await popup('Check the harbor 2');

  history.back();
  await popup('Draw the harbor 1');
  expect(layer()?.querySelector('.keeps-place')).toBe(first);
  expect(first?.scrollTop).toBe(70);
  history.forward();
  await popup('Check the harbor 2');

  layer()?.querySelector<HTMLElement>('[aria-label="Close"]')?.click();
  await popup('Draw the harbor 1');
  history.back(); // to before it was closed
  await popup('Check the harbor 2');
});

test('a place is found again as it was left, also after the page is loaded again', async () => {
  const scrolled = (top: number) => vi.waitFor(() => expect(main()?.scrollTop).toBe(top));
  const close = open('#/tasks/all');
  await scrolled(0);
  main()?.scrollTo(0, 70);
  location.hash = '#/tasks/statuses';
  await scrolled(0);
  location.hash = '#/tasks/all';
  await scrolled(70);
  close();
  readAgain();
  open('#/tasks/all');
  await scrolled(70);
});

test('what is gone or damaged never breaks the page', async () => {
  sessionStorage.setItem('glop:saltport:scroll:tasks/statuses', '{"left":');
  sessionStorage.setItem('glop:saltport:filters:tasks/statuses', '[1]');
  open('#/old/tab?over=record/deleted');
  await vi.waitFor(() => expect(layer()?.textContent).toBe('This record is no longer available.'));
  expect(main()).not.toBeNull();
});
