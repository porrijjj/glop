// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest';
import { EXAMPLE, glopperWith } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

const parts = () => [...document.querySelectorAll('dialog a')].find(({ textContent }) => textContent === 'Parts');

test('a link to what is open says which page is behind it, also where nobody chose one', async () => {
  const glopper = await glopperWith();
  onTestFinished(glopper.close);
  const { calls, end } = await glopper.start();
  onTestFinished(end);
  location.hash = `#//?over=${encodeURIComponent(`record/${EXAMPLE.lantern}?step=carve`)}`;
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  onTestFinished(openPage(page, calls));
  await soon(() =>
    expect(parts()?.getAttribute('href')).toContain(`#/overview/open-work?over=record%2F${EXAMPLE.lantern}`),
  );
});
