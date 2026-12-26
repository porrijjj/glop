// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest';
import { madeUp } from '#page/made-up/answers.ts';
import { soon } from '#page/made-up/soon.ts';
import { start } from '#page/made-up/start.ts';
import { openPage } from './open.tsx';

const parts = () => [...document.querySelectorAll('dialog a')].find(({ textContent }) => textContent === 'Parts');

test('a link to what is open says which page is behind it, also where nobody chose one', async () => {
  const { calls, end } = await start(madeUp(10).answers);
  onTestFinished(end);
  location.hash = '#//?over=record/lantern';
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  await soon(() => expect(parts()?.getAttribute('href')).toContain('#/overview/open-work?over=record%2Flantern'));
});
