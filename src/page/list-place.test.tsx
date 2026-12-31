// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { does, glopperWith } from '#page/testing/glopper.ts';
import { holding } from '#page/testing/held.ts';
import { drawn, layOut, main, scroll, TALL } from '#page/testing/laid-out.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

/** A long list, the newest first, with nothing chosen in it. */
async function opened() {
  const glopper = await glopperWith(1000);
  onTestFinished(glopper.close);
  vi.spyOn(does, 'find');
  onTestFinished(() => void vi.restoreAllMocks());
  const { calls, end } = await glopper.start();
  onTestFinished(end);
  onTestFinished(layOut());
  location.hash = '#/tasks/all';
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  return glopper;
}

/** As when somebody does it in another window. */
function sortBy(order: { by: string; down: boolean } | null) {
  const key = 'glopper:saltport:order:tasks/all';
  localStorage.setItem(key, JSON.stringify(order));
  dispatchEvent(new StorageEvent('storage', { key }));
}

/** How many records the toolbar says there are. */
const count = () => document.querySelector('output')?.textContent;
const shows = (name: string) => soon(() => expect(drawn()).toContain(name));
/** The record beside the list. */
const beside = (name: string) => soon(() => expect(document.querySelector('main h2')?.textContent).toBe(name));
const isAtTop = () => soon(() => expect(main()?.scrollTop).toBe(0));

test('another order starts at the top, also after a change and when somebody goes on before all of it is here', async () => {
  const { find } = does;
  const glopper = await opened();
  await shows('Task 1');
  scroll(500 * TALL);
  await shows('Task 501');
  glopper.add('A new one'); // the first in both orders from now on
  await soon(() => expect(document.body.textContent).toContain('A new one'));
  sortBy({ by: 'name', down: false });
  await isAtTop();
  await shows('A new one');

  glopper.add('A newer one');
  await shows('A newer one');
  scroll(500 * TALL);
  await soon(() => expect(drawn()).not.toContain('A new one'));
  const { held, asked, answer } = holding(find);
  vi.mocked(does.find).mockImplementation(answer);
  sortBy(null); // it shows as it was, and Glopper is asked what has changed since
  await soon(() => expect(asked.join(' ')).toContain('list'));
  dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  held.list.resolve();
  held.rows.resolve();
  await shows('A newer one');
  await isAtTop();
});

test('a chosen record comes onto the screen each time, also in another order, and stays there when nobody has chosen one any more', async () => {
  const { ids, add } = await opened();
  await beside('Task 1');
  location.hash = `#/tasks/all?on=${ids[500]}`;
  await shows('Task 501');
  const top = main()?.scrollTop;
  location.hash = '#/tasks/all';
  await beside('Task 1');
  expect(main()?.scrollTop).toBe(top);
  scroll(0);
  await shows('Task 1');
  location.hash = `#/tasks/all?on=${ids[500]}`;
  await shows('Task 501');

  sortBy({ by: 'name', down: true });
  await soon(() => expect(drawn()).toContain('Task 500'));
  const before = count();
  add(...Array.from({ length: 100 }, (_, i) => `New ${i}`));
  await soon(() => expect(count()).not.toBe(before));
  sortBy(null); // it shows as it was first, and the new ones come above it
  await soon(() => expect(main()?.scrollTop).toBeGreaterThan(590 * TALL));
  await shows('Task 501');
});

test('a list that somebody leaves before its rows are here comes back to them, also after a change', async () => {
  const { find } = does;
  const glopper = await opened();
  await shows('Task 1');
  const { held, asked, answer } = holding(find);
  vi.mocked(does.find).mockImplementation(answer);
  held.list.resolve();
  scroll(500 * TALL);
  await soon(() => expect(asked).toContain('rows 500'));
  location.hash = '#/tasks/statuses';
  await isAtTop();
  glopper.add(...Array.from({ length: 20 }, (_, i) => `New ${i}`));
  location.hash = '#/tasks/all';
  await soon(() => expect(main()?.scrollTop).toBe(520 * TALL));
  held.rows.resolve();
  await shows('Task 501');
  expect(main()?.scrollTop).toBe(520 * TALL);
});
