// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { does, glopperWith } from '#page/testing/glopper.ts';
import { layOut } from '#page/testing/laid-out.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

// The box with looks is for a real browser
vi.mock('#page/pieces/editor/open.ts', () => Promise.reject(new Error('not here')));

const over = (record: string) => `#/overview/open-work?over=record%2F${record}`;
const popup = () => document.querySelector('dialog');
const openTab = () => document.querySelector('dialog nav [aria-current]')?.textContent;
const tabs = () => [...document.querySelectorAll('dialog nav a[href]')].map(({ textContent }) => textContent);
const box = () => document.querySelector<HTMLTextAreaElement>('dialog textarea');
/** React only hears of a value that the browser itself has set. */
const write = (text: string) => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(box(), text);
  box()?.dispatchEvent(new Event('input', { bubbles: true }));
};

type Glopper = Awaited<ReturnType<typeof glopperWith>>;
const BY = { 'requested-by': 'Theo' };
const TORCH = { type: 'asset', folder: 'assets/torch', properties: { ...BY, 'assets/asset-type': 'props/still' } };

test.each([
  {
    what: 'an epic without work, whose first task comes',
    made: { type: 'epic', properties: BY },
    happens: ({ asking }: Glopper, epic: string) =>
      asking.add({ type: 'task', name: 'Hang torches', properties: { ...BY, 'tasks/epic': epic }, by: 'Theo' }),
    tab: 'Work',
    holds: 'Hang torches',
  },
  {
    what: 'an asset that nobody has begun, whose first stage begins',
    made: TORCH,
    happens: ({ asking, save }: Glopper, name: string) => {
      save('assets/torch/sketch.psd', 'A stick with a flame');
      return asking.attach({ name, stage: 'sketch', files: ['assets/torch/sketch.psd'], by: 'Theo' });
    },
    tab: 'Sketch',
    holds: 'sketch.psd',
  },
])('$what, stays at Details while somebody writes there, and opens at $tab the next time', async (one) => {
  onTestFinished(layOut());
  const keeping = vi.spyOn(does, 'keepDraft');
  onTestFinished(() => keeping.mockRestore());
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const { calls, end } = await glopper.start();
  onTestFinished(end);
  const { row } = await glopper.asking.add({ ...one.made, name: 'Light the cave', by: 'Theo' });
  location.hash = over(row.id);
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));

  await soon(() => expect(box()).not.toBeNull());
  const first = box();
  first?.focus();
  write('Start with');
  await one.happens(glopper, row.id);
  await soon(() => expect(tabs()).toContain(one.tab));
  expect([box(), document.activeElement, openTab()]).toEqual([first, first, 'Details']);
  write('Start with the torches');
  await soon(() => expect(first?.value).toBe('Start with the torches'));
  first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await soon(() => expect(first?.value).toBe(''));
  await soon(() => expect(popup()?.textContent).toContain('Start with the torches'));

  location.hash = '#/overview/open-work';
  await soon(() => expect(popup()).toBeNull());
  location.hash = over(row.id);
  await soon(() => expect(popup()?.textContent).toContain(one.holds));
  expect(openTab()).toBe(one.tab);
  // Until nothing is left of the draft, its folder can't be taken away
  await soon(() => expect(keeping.mock.settledResults.at(-1)?.type).toBe('fulfilled'));
});
