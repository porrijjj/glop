// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest';
import { madeUp } from '#page/made-up/answers.ts';
import { soon } from '#page/made-up/soon.ts';
import { start } from '#page/made-up/start.ts';
import { openPage } from './open.tsx';

const shown = () => document.querySelector('dialog')?.textContent;
/** What each group is called, with how many are in it, and what follows its heading. */
const inOrder = (...all: readonly string[]) => new RegExp(all.map((words) => RegExp.escape(words)).join('.*'), 'u');
const goTo = (stage: string) => {
  location.hash = `#/overview/assets?over=${encodeURIComponent(`record/lantern?step=${stage}`)}`;
};

test('a stage says where its files stand, what was found, which tag it needs and what it waits for', async () => {
  onTestFinished(() => {
    sessionStorage.clear();
    dispatchEvent(new StorageEvent('storage')); // so the page lets go of what it held of it
  });
  const { calls, end } = await start(madeUp(10).answers);
  onTestFinished(end);
  goTo('reference');
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  await soon(() =>
    expect(shown()).toMatch(inOrder('In review1', 'handle.png', 'Done2', 'pier-at-dusk.png', 'old-lamp.png')),
  );

  goTo('shape&sub=validations');
  await soon(() =>
    expect(shown()).toMatch(inOrder('Choose a tag for Location', 'Ring: Waiting for Glass to be done.')),
  );
  await soon(() =>
    expect(shown()).toMatch(
      inOrder('Fail2', 'Outline', 'A quarter wider than the drawing.', 'Not run yet2', 'Mesh budget', 'Pass2'),
    ),
  );
});
