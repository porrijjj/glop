// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest';
import { EXAMPLE, glopWith } from '#page/testing/glop.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

const shown = () => document.querySelector('dialog')?.textContent;
/** What each group is called, with how many are in it, and what follows its heading. */
const inOrder = (...all: readonly string[]) => new RegExp(all.map((words) => RegExp.escape(words)).join('.*'), 'u');
const goTo = (id: string, stage: string) => {
  location.hash = `#/overview/assets?over=${encodeURIComponent(`record/${id}?step=${stage}`)}`;
};

test('a stage says where its files stand, what was found, which tag it needs and what it waits for', async () => {
  onTestFinished(() => {
    sessionStorage.clear();
    dispatchEvent(new StorageEvent('storage')); // so the page lets go of what it held of it
  });
  const glop = await glopWith();
  onTestFinished(glop.close);
  const { calls, end } = await glop.start();
  onTestFinished(end);
  goTo(EXAMPLE.lantern, 'sketch');
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  await soon(() => expect(shown()).toMatch(inOrder('Done3', 'Drawing', 'Colors', 'Notes')));

  goTo(EXAMPLE.lantern, 'carve&sub=parts');
  await soon(() =>
    expect(shown()).toMatch(inOrder('Needs changes1', 'Glass', 'In review1', 'Handle', 'Waiting1', 'Cap')),
  );

  goTo(EXAMPLE.lantern, 'carve&sub=validations');
  await soon(() =>
    expect(shown()).toMatch(
      inOrder(
        'Cap: Waiting for Handle to finish.',
        'Fail2',
        'Outline',
        'Still a quarter wider than the drawing.',
        'Not run5',
        'Triangle budget',
        'Pass6',
      ),
    ),
  );

  goTo(EXAMPLE.untagged, 'build&sub=validations');
  await soon(() => expect(shown()).toMatch(inOrder('Choose a tag for Camera distance', 'Close-up', 'Mid-range')));
});
