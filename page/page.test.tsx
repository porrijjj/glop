// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { madeUp } from '#page/made-up/answers.ts';
import { soon } from '#page/made-up/soon.ts';
import { start } from '#page/made-up/start.ts';
import { openPage } from './open.tsx';

const ends: (() => void)[] = [];
let calls = '';
let stop = () => {};
let records = madeUp(0);
beforeEach(async () => {
  records = madeUp(1000);
  const server = await start(records.answers);
  ({ calls, end: stop } = server);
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
const popup = (name: string) => soon(() => expect(layer()?.querySelector('h2')?.textContent).toBe(name));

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

const people = () => document.querySelectorAll<HTMLElement>('[name="person"]');

test('the page asks once who you are, before anything else', async () => {
  const server = await start(madeUp(10, false).answers);
  ends.push(server.end);
  ({ calls } = server);
  const close = open('#/tasks/all?over=record/task-0');
  await soon(() => expect(people()).toHaveLength(2));
  expect(document.querySelector('header')).toBe(null);
  people()[1]?.click();
  [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Continue')?.click();
  await popup('Draw the harbor 1');

  close();
  open('#/tasks/all?over=record/task-1');
  await popup('Check the harbor 2');
});

/** Waits until this is so, with a clock that runs faster meanwhile. */
const later = (isSo: () => void) =>
  soon(() => {
    vi.advanceTimersByTime(100);
    isSo();
  });
const fastClock = () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  ends.push(() => vi.useRealTimers());
};

test('a user who was set up in another window is that one here too', async () => {
  fastClock();
  const { answers } = madeUp(10, false);
  const server = await start(answers);
  ends.push(server.end);
  ({ calls } = server);
  open('#/tasks/all?over=record/task-0');
  await soon(() => expect(people()).toHaveLength(2));
  await answers.you({ as: 'theo' });
  await later(() => expect(layer()?.querySelector('h2')?.textContent).toBe('Draw the harbor 1'));
});

/** How high a row of the list is. */
const TALL = 51;
const scrolls = (one: Element) => one.closest('.keeps-place');

/** happy-dom lays nothing out: what scrolls is 500 px high here, what is around the rows as high as 1000 of them, and the rest as one. */
function layOut() {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function height(this: HTMLElement) {
    if (scrolls(this) === this) return 500;
    return this.querySelector('[data-index]') ? 1000 * TALL : TALL;
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function box(this: HTMLElement) {
    return new DOMRect(0, scrolls(this) === this ? 0 : -(scrolls(this)?.scrollTop ?? 0), 800, TALL);
  });
  ends.push(() => vi.restoreAllMocks());
}

const scroll = (top: number) => {
  main()?.scrollTo(0, top);
  main()?.dispatchEvent(new Event('scroll'));
};
/** The names of the records on the screen, with nothing for one that isn't here yet. */
const drawn = () =>
  [...document.querySelectorAll('main [data-index]')].map((row) => row.querySelector('a')?.textContent ?? '');

const shows = (name: string) => soon(() => expect(drawn()).toContain(name));

const scrolled = (top: number) => soon(() => expect(main()?.scrollTop).toBe(top));

test('a place is found again as it was left, also after the page is loaded again', async () => {
  layOut();
  const close = open('#/tasks/all');
  await shows('Draw the harbor 1');
  scroll(500 * TALL + 10);
  await shows('Measure the map 500');
  location.hash = '#/tasks/statuses';
  await scrolled(0);
  location.hash = '#/tasks/all';
  await scrolled(500 * TALL + 10);
  scroll(500 * TALL + 10); // a browser says this by itself
  await shows('Measure the map 500');
  close();
  readAgain();
  open('#/tasks/all');
  await soon(() => expect(main()?.scrollTop).toBe(500 * TALL + 10));
});

const cards = () =>
  [...document.querySelectorAll('dialog article h3')]
    .filter((one) => layer()?.contains(one) === true)
    .map((one) => one.textContent);
/** React only hears of a value that the browser itself has set. */
function type(field: HTMLInputElement | HTMLTextAreaElement | null | undefined, text: string) {
  Object.getOwnPropertyDescriptor(field?.constructor.prototype, 'value')?.set?.call(field, text);
  field?.dispatchEvent(new Event('input', { bubbles: true }));
}
const search = () => layer()?.querySelector<HTMLInputElement>('input[type="search"]');

test('a record holds what belongs to it, and what you look for there is still there on the way back', async () => {
  layOut();
  open('#/tasks/all?over=record/task-0');
  await soon(() => expect(cards()).toContain('Old barrel'));
  const field = search();
  field?.focus();
  type(field, 'tall');
  await soon(() => expect(cards()).not.toContain('Old barrel'));

  location.hash = '#/tasks/all?over=record/task-0&over=record/tall-lantern';
  await popup('Harbor lantern, tall');
  history.back();
  await popup('Draw the harbor 1');
  expect(search()?.value).toBe('tall');
  expect(cards()).toContain('Harbor lantern, tall');
  expect(cards()).not.toContain('Old barrel');
});

const link = (name: string) =>
  [...(layer()?.querySelectorAll('a') ?? [])].find((one) => one.textContent?.startsWith(name));

test('an asset opens at its furthest stage, and a part leads back to where it was opened', async () => {
  open('#/overview/assets?over=record/lantern');
  await popup('Harbor lantern');
  await soon(() => expect(link('Main')).toBeDefined());
  expect(link('Shape')?.getAttribute('aria-current')).toBe('step');
  expect(link('Refinement')?.hasAttribute('href')).toBe(false); // nothing was made for it yet

  link('Validations')?.click();
  await soon(() => expect(layer()?.textContent).toContain('A quarter wider than the drawing.'));
  expect(layer()?.textContent).toContain('Choose a tag for Location');
  link('Parts')?.click();
  await soon(() => expect(layer()?.textContent).toContain('Nothing handed in yet'));
  link('Glass')?.click();
  await soon(() => expect(layer()?.querySelector('h2')?.textContent).toContain('Glass'));
  history.back();
  await popup('Harbor lantern');
  expect(link('Parts')?.getAttribute('aria-current')).toBe('page');
});

const box = () => layer()?.querySelector('textarea');

test('what you write stays until it is sent, and then is in the log of its record', async () => {
  layOut();
  open('#/tasks/all');
  location.hash = '#/tasks/all?over=record/tall-lantern';
  await soon(() => expect(box()).toBeInstanceOf(HTMLTextAreaElement));
  type(box(), 'Hang it higher.');
  history.back();
  await soon(() => expect(layer()).toBeUndefined());
  history.forward();
  await soon(() => expect(box()?.value).toBe('Hang it higher.'));

  box()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await soon(() => expect(box()?.value).toBe(''));
  await soon(() => expect(layer()?.textContent).toContain('Hang it higher.'));
});

test('what is gone or damaged never breaks the page', async () => {
  sessionStorage.setItem('glop:saltport:scroll:tasks/statuses', '{"left":');
  sessionStorage.setItem('glop:saltport:filters:tasks/statuses', '[1]');
  open('#/old/tab?over=record/deleted');
  await soon(() => expect(layer()?.textContent).toBe('This record is no longer available.'));
  expect(main()).not.toBeNull();
});

test('a change keeps the rows on the screen, their focus and the place, also while someone scrolls up', async () => {
  layOut();
  open('#/tasks/all');
  await shows('Draw the harbor 1');
  scroll(500 * TALL);
  await shows('Measure the map 500');
  const row = [...document.querySelectorAll<HTMLElement>('main a')].find((one) => one.textContent?.endsWith(' 505'));
  row?.focus();
  const seen = new Set<number>();
  const watching = new MutationObserver(() => seen.add(drawn().filter((text) => text === '').length));
  watching.observe(document.body, { childList: true, subtree: true });

  const { find } = records.answers;
  const { promise, resolve } = Promise.withResolvers<void>();
  records.answers.find = async (question) => {
    const answer = await find(question);
    await promise;
    return answer;
  };
  for (let i = 0; i < 20; i += 1) records.add(`New ${i}`);
  scroll(497 * TALL);
  resolve();
  await soon(() => expect(main()?.scrollTop).toBe(517 * TALL));
  watching.disconnect();
  expect(drawn()).toContain('Measure the map 500');
  expect([...seen]).toEqual([0]);
  expect(document.activeElement).toBe(row);
});

async function* once(until: Promise<void>) {
  yield { project: 'saltport', version: null, why: 'This project needs a newer glop' };
  await until;
  yield { project: 'saltport', version: '1' };
  throw new Error('The folder can’t be read');
}
const says = (words: string) => soon(() => expect(document.body.textContent).toContain(words));

test('what may be old is said, and glop is asked again by itself', async () => {
  fastClock();
  const { watch, find } = records.answers;
  const { promise, resolve } = Promise.withResolvers<void>();
  records.answers.watch = () => once(promise);
  open('#/tasks/all');
  await says('This project needs a newer glop');
  resolve();
  await says('What you see may be out of date. The folder can’t be read');
  records.answers.watch = watch;
  await later(() => expect(document.body.textContent).not.toContain('may be out of date'));
  records.answers.find = () => {
    throw new Error('This list can’t be read');
  };
  records.add('New');
  await says('What you see may be out of date. This list can’t be read');
  records.answers.find = find;
  records.add('Newer');
  await soon(() => expect(document.body.textContent).not.toContain('may be out of date'));
});

test('a record that is opened while glop isn’t running says so, and comes once it is back', async () => {
  layOut();
  const port = Number(new URL(calls).port);
  open('#/tasks/all');
  await shows('Draw the harbor 1');
  stop();
  await says('glop isn’t running');
  location.hash = '#/tasks/all?over=record/task-1';
  await soon(() => expect(layer()?.textContent).toContain('glop isn’t running'));
  expect(document.querySelector('dialog')?.className).not.toContain('opacity-none');
  const { end } = await start(records.answers, port);
  ends.push(end);
  await popup('Check the harbor 2');
});
