// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { EXAMPLE, glopperWith } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

/** Opens the page at this address, over a Glopper with the example. Gives back how to ask that for anything else. */
async function openAt(hash: string) {
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const { calls, end } = await glopper.start();
  onTestFinished(end);
  location.hash = hash;
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  return glopper.asking;
}

/** Without any size, a list would draw nothing. */
function giveSizes(): void {
  for (const size of ['offsetHeight', 'clientHeight'] as const)
    vi.spyOn(HTMLElement.prototype, size, 'get').mockReturnValue(500);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 20));
  onTestFinished(() => void vi.restoreAllMocks());
}

const link = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('dialog a')].find(({ textContent }) => textContent === name);
const cards = () => [...document.querySelectorAll('main a[href*="over="]')];
const group = () => document.querySelector<HTMLElement>('dialog button[aria-expanded="true"]');
const openTab = () => document.querySelector('dialog nav [aria-current]')?.textContent;
const over = (record: string) => `#/overview/open-work?over=${encodeURIComponent(`record/${record}`)}`;

test('a link to what is open says which page is behind it, also where nobody chose one', async () => {
  await openAt(`#//?over=${encodeURIComponent(`record/${EXAMPLE.lantern}?step=carve`)}`);
  await soon(() =>
    expect(link('Parts')?.getAttribute('href')).toContain(`#/overview/open-work?over=record%2F${EXAMPLE.lantern}`),
  );
});

test('a link to a line of an asset opens Details, with a reply marked in its comment', async () => {
  giveSizes();
  await openAt(`#/overview/assets?over=${encodeURIComponent(`record/${EXAMPLE.bell}?at=pxzvz94bb8`)}`);
  await soon(() =>
    expect(document.querySelector('.chosen-line')?.textContent).toContain('Softened the first few milliseconds'),
  );
  expect(link('Details')?.getAttribute('aria-current')).toBe('page');
});

test('an epic opens at its work, and at Details when it has none or the address says so', async () => {
  giveSizes();
  const asking = await openAt(over(EXAMPLE.harbor));
  await soon(() => expect(openTab()).toBe('Work'));
  link('Details')?.click();
  await soon(() => expect(openTab()).toBe('Details'));
  expect(location.hash).toBe(over(`${EXAMPLE.harbor}?in=details`));

  location.hash = over(EXAMPLE.harbor);
  await soon(() => expect(openTab()).toBe('Work'));
  const { comment } = await asking.comment({ name: EXAMPLE.harbor, text: 'Hang it higher.', by: 'Theo' });
  location.hash = over(`${EXAMPLE.harbor}?at=${comment.id}`);
  await soon(() => expect(document.querySelector('.chosen-line')?.textContent).toContain('Hang it higher.'));
  expect(openTab()).toBe('Details');

  const { row } = await asking.add({
    type: 'epic',
    name: 'Light the cave',
    properties: { 'requested-by': 'Theo' },
    by: 'Theo',
  });
  location.hash = over(row.id);
  await soon(() => expect(document.querySelector('dialog')?.textContent).toMatch(/Light the cave.*Activity/u));
  expect(openTab()).toBeUndefined();
});

test('no card behind a popup changes when that opens or closes, or a large page would make it slow', async () => {
  giveSizes();
  await openAt('#/overview/open-work');
  await soon(() => expect(cards().length).toBeGreaterThan(1));
  const changed: Node[] = [];
  const watching = new MutationObserver((all) => {
    changed.push(...all.map(({ target }) => target));
  });
  onTestFinished(() => watching.disconnect());
  for (const card of cards()) watching.observe(card, { attributeFilter: ['href'] });
  location.hash = `#/overview/open-work?over=${encodeURIComponent(`record/${EXAMPLE.lantern}`)}`;
  await soon(() => expect(document.querySelector('dialog')?.textContent).toContain('lantern.glb'));
  location.hash = '#/overview/open-work';
  await soon(() => expect(document.querySelector('dialog')).toBeNull());
  expect(changed).toEqual([]);
});

test('a press in a stage that shows in place of a missing one works, and its subtab stays', async () => {
  giveSizes();
  await openAt(over(`${EXAMPLE.lantern}?step=gone&sub=validations`));
  await soon(() => expect(group()?.textContent).toContain('Not run'));
  const pressed = group();
  pressed?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  await soon(() => expect(location.hash).not.toContain('gone'));
  pressed?.click();
  await soon(() => expect(pressed?.getAttribute('aria-expanded')).toBe('false'));
  expect(pressed?.isConnected).toBe(true);
  expect(link('Validations')?.getAttribute('aria-current')).toBe('page');
});
