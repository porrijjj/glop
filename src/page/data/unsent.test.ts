// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import type { App } from '#calls/app.ts';
import { recordId } from '#calls/shapes/ids.ts';
import { glopperWith, project } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { THEO } from '#page/testing/you.ts';
import { connect } from './connection.ts';

test('nothing is lost when two windows write in the same place while Glopper is away', async () => {
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const { calls, port, end } = await glopper.start();
  const [one, other] = [calls, calls].map((address) => {
    const window = connect(address);
    onTestFinished(async () => {
      await window.close();
    });
    const unsent = window.unsentBy(recordId.parse(THEO), project);
    onTestFinished(unsent.listen(() => {}));
    return { write: (text: string) => unsent.change('here', { text }), text: () => unsent.get('here')?.text };
  });
  one?.write('Hang');
  expect(closes()).toBe(true); // it is handed over
  await soon(() => expect(other?.text()).toBe('Hang'));
  end();
  one?.write('Hang it higher.');
  await soon(() => expect(closes()).toBe(false));
  other?.write('Hang');
  other?.write('Hang it lower.');
  onTestFinished((await glopper.start(port)).end);
  await soon(() => {
    expect(one?.text()).toBe(other?.text());
    expect(one?.text()?.split('\n\n').toSorted()).toEqual(['Hang it higher.', 'Hang it lower.']);
  });
  one?.write('Hang it.');
  await soon(() => expect(other?.text()).toBe('Hang it.'));
  expect(closes()).toBe(true);
});

/** Whether nothing on the page keeps it open. */
const closes = () => dispatchEvent(new Event('beforeunload', { cancelable: true }));

test('neither the app nor a browser lets a page go while a file is still on its way', async () => {
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const { calls, end } = await glopper.start();
  onTestFinished(end);
  const window = connect(calls);
  onTestFinished(async () => {
    await window.close();
  });
  const unkept = vi.fn<App['unkept']>();
  const arrives = Promise.withResolvers<Response>();
  vi.stubGlobal('fetch', () => arrives.promise);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const unsent = window.unsentBy(recordId.parse(THEO), project);
  onTestFinished(unsent.listen(() => {}));
  expect(closes()).toBe(true);
  unsent.adding.add('here', [new File(['eggs'], 'list.txt')]);
  expect(closes()).toBe(false); // in a browser
  vi.stubGlobal('glopper', { unkept });
  expect(closes()).toBe(false);
  expect(unkept).toHaveBeenLastCalledWith({ words: false, file: 'list.txt' });
  unsent.change('here', { text: 'Two dozen.' });
  expect(closes()).toBe(false);
  expect(unkept).toHaveBeenLastCalledWith({ words: true, file: 'list.txt' });
  arrives.resolve(Response.json({ type: null }));
  await soon(() => expect(unsent.get('here')?.files).toMatchObject([{ name: 'list.txt' }]));
  await soon(() => expect(closes()).toBe(true));
});
