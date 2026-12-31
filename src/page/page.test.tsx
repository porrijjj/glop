// @vitest-environment happy-dom
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import { does, EXAMPLE, glopperWith, project, Refused } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

// The box with looks is for a real browser, and would stay for the files after this one
vi.mock('#page/pieces/editor/open.ts', () => Promise.reject(new Error('not here')));

const ends: (() => void)[] = [];
let calls = '';
let stop = () => {};
const glopper = await glopperWith(1000);
const [first = '', second = ''] = glopper.ids;
const { find, watch } = does;
afterAll(glopper.close);
beforeEach(async () => {
  await glopper.beTheo();
  // What Glopper answers can then be held or refused
  for (const name of ['find', 'watch'] as const) vi.spyOn(does, name);
  const server = await glopper.start();
  ({ calls, end: stop } = server);
  ends.push(server.end);
});
afterEach(() => {
  for (const end of ends.splice(0).toReversed()) end();
  vi.restoreAllMocks();
  glopper.undo();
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
  open(`#/tasks/all?over=record/${first}`);
  await popup('Task 1');
  const place = layer()?.querySelector('.keeps-place');
  place?.scrollTo(0, 70);
  location.hash = `#/tasks/all?over=record/${first}&over=record/${second}`;
  await popup('Task 2');

  history.back();
  await popup('Task 1');
  expect(layer()?.querySelector('.keeps-place')).toBe(place);
  expect(place?.scrollTop).toBe(70);
  history.forward();
  await popup('Task 2');

  layer()?.querySelector<HTMLElement>('[aria-label="Close"]')?.click();
  await popup('Task 1');
  history.back(); // to before it was closed
  await popup('Task 2');
});

const people = () => document.querySelectorAll<HTMLElement>('[name="person"]');

test('the page asks once who you are, before anything else', async () => {
  glopper.beNobody();
  const close = open(`#/tasks/all?over=record/${first}`);
  await soon(() => expect(people()).toHaveLength(2));
  expect(document.querySelector('header')).toBe(null);
  people()[1]?.click();
  [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Continue')?.click();
  await popup('Task 1');

  close();
  open(`#/tasks/all?over=record/${second}`);
  await popup('Task 2');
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
  glopper.beNobody();
  open(`#/tasks/all?over=record/${first}`);
  await soon(() => expect(people()).toHaveLength(2));
  await glopper.beTheo();
  await later(() => expect(layer()?.querySelector('h2')?.textContent).toBe('Task 1'));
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
  await shows('Task 1');
  scroll(500 * TALL + 10);
  await shows('Task 501');
  location.hash = '#/tasks/statuses';
  await scrolled(0);
  location.hash = '#/tasks/all';
  await scrolled(500 * TALL + 10);
  scroll(500 * TALL + 10); // a browser says this by itself
  await shows('Task 501');
  close();
  readAgain();
  open('#/tasks/all');
  await soon(() => expect(main()?.scrollTop).toBe(500 * TALL + 10));
});

const link = (name: string) =>
  [...(layer()?.querySelectorAll('a') ?? [])].find((one) => one.textContent?.startsWith(name));
/** React only hears of a value that the browser itself has set. */
function type(field: HTMLInputElement | HTMLTextAreaElement | null | undefined, text: string) {
  Object.getOwnPropertyDescriptor(field?.constructor.prototype, 'value')?.set?.call(field, text);
  field?.dispatchEvent(new Event('input', { bubbles: true }));
}
const search = () => layer()?.querySelector<HTMLInputElement>('input[type="search"]');

test('a record holds what belongs to it, and what you look for there is still there on the way back', async () => {
  layOut();
  open(`#/tasks/all?over=record/${EXAMPLE.harbor}%3Fin%3Dwork`);
  await soon(() => expect(link('Place barrels')).toBeDefined());
  const field = search();
  field?.focus();
  type(field, 'lanterns');
  await soon(() => expect(link('Place barrels')).toBeUndefined());

  link('Place lanterns')?.click();
  await popup('Place lanterns along the pier');
  history.back();
  await popup('Dress the harbor');
  expect(search()?.value).toBe('lanterns');
  expect(link('Place lanterns')).toBeDefined();
  expect(link('Place barrels')).toBeUndefined();
});

test('an asset opens at its furthest stage, and a part leads back to where it was opened', async () => {
  open(`#/overview/assets?over=record/${EXAMPLE.lantern}`);
  await popup('Harbor lantern');
  await soon(() => expect(link('Main')).toBeDefined());
  expect(link('Build')?.getAttribute('aria-current')).toBe('step');
  expect(link('Paint')?.hasAttribute('href')).toBe(false); // nothing was made for it yet

  link('Carve')?.click();
  await soon(() => expect(link('Carve')?.getAttribute('aria-current')).toBe('step'));
  link('Validations')?.click();
  await soon(() => expect(layer()?.textContent).toContain('quarter wider than the drawing.'));
  link('Parts')?.click();
  await soon(() => expect(link('Glass')).toBeDefined());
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
  location.hash = `#/tasks/all?over=record/${EXAMPLE.lanterns}`;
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
  sessionStorage.setItem('glopper:saltport:scroll:tasks/statuses', '{"left":');
  sessionStorage.setItem('glopper:saltport:filters:tasks/statuses', '[1]');
  open('#/old/tab?over=record/deleted');
  await soon(() => expect(layer()?.textContent).toBe('This record is no longer available.'));
  expect(main()).not.toBeNull();
});

test('a change keeps the rows on the screen, their focus and the place, also while someone scrolls up', async () => {
  layOut();
  open('#/tasks/all');
  await shows('Task 1');
  scroll(500 * TALL);
  await soon(() => expect(['Task 501', ''].map((name) => drawn().includes(name))).toEqual([true, false])); // and no gap
  const row = [...document.querySelectorAll<HTMLElement>('main a')].find((one) => one.textContent?.endsWith(' 505'));
  row?.focus();
  const seen = new Set<number>();
  const watching = new MutationObserver(() => seen.add(drawn().filter((text) => text === '').length));
  watching.observe(document.body, { childList: true, subtree: true });

  const { promise, resolve } = Promise.withResolvers<void>();
  vi.mocked(does.find).mockImplementation(async (...asked) => {
    const answer = await find(...asked);
    await promise;
    return answer;
  });
  glopper.add(...Array.from({ length: 20 }, (_, i) => `New ${i}`));
  scroll(497 * TALL);
  resolve();
  await soon(() => expect(main()?.scrollTop).toBe(517 * TALL));
  watching.disconnect();
  expect(drawn()).toContain('Task 501');
  expect([...seen]).toEqual([0]);
  expect(document.activeElement).toBe(row);
});

async function* once(until: Promise<void>) {
  yield { project, version: null, why: 'This project needs a newer Glopper' };
  await until;
  yield { project, version: '1' };
  throw new Error('The folder can’t be read');
}
const says = (words: string) => soon(() => expect(document.body.textContent).toContain(words));

/** It is only said when it lasts. */
const soonSays = (words: string) =>
  later(() => {
    expect(document.body.textContent).toContain(`Can’t refresh${words}`);
  });

test('what may be old is said, and Glopper is asked again by itself', async () => {
  fastClock();
  const { promise, resolve } = Promise.withResolvers<void>();
  vi.mocked(does.watch).mockImplementation(() => once(promise));
  open('#/tasks/all');
  await says('This project needs a newer Glopper');
  resolve();
  await soonSays('The folder can’t be read');
  vi.mocked(does.watch).mockImplementation(watch);
  await later(() => expect(document.body.textContent).not.toContain('Can’t refresh'));
  vi.mocked(does.find).mockRejectedValue(new Refused('This list can’t be read'));
  glopper.add('New');
  await soonSays('This list can’t be read');
  vi.mocked(does.find).mockImplementation(find);
  glopper.add('Newer');
  await later(() => expect(document.body.textContent).not.toContain('Can’t refresh'));
});

test('a record that is opened while Glopper can’t be reached says so, and comes once it is back', async () => {
  layOut();
  const port = Number(new URL(calls).port);
  open('#/tasks/all');
  await shows('Task 1');
  stop();
  location.hash = `#/tasks/all?over=record/${second}`;
  await soon(() => expect(layer()?.textContent).toContain('Connection lost'));
  expect(document.querySelector('dialog')?.className).not.toContain('opacity-none');
  const { end } = await glopper.start(port);
  ends.push(end);
  await popup('Task 2');
});
