// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EXAMPLE, glopperWith } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

const shown = () => document.querySelector('dialog')?.textContent;
const goTo = (id: string, inside = '') => {
  location.hash = `#/overview/assets?over=${encodeURIComponent(`record/${id}${inside}`)}`;
};

let glopper: Awaited<ReturnType<typeof glopperWith>>;
let ends: (() => unknown)[];
beforeEach(async () => {
  glopper = await glopperWith();
  const { calls, end } = await glopper.start();
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  ends = [openPage(page, calls), end, glopper.close];
});
afterEach(async () => {
  for (const end of ends) await end();
  sessionStorage.clear();
  dispatchEvent(new StorageEvent('storage')); // so the page lets go of what it held of it
});

/** A fork of the lantern, which begins at this stage. */
async function fork(stage: string, on: string): Promise<string> {
  const takes = { name: EXAMPLE.lantern, stage, on, called: 'Cracked lantern', folder: 'assets/cracked', by: 'ann' };
  return (await glopper.asking.fork(takes)).row.id;
}

/** Its Sketch, by somebody who made none of it. */
async function approve(name: string): Promise<void> {
  const at = { name, stage: 'sketch' };
  const { step } = await glopper.asking.move({ ...at, status: 'in review', by: 'ann' });
  const { workflow } = await glopper.asking.show({ name });
  const revision = workflow?.steps.find(({ id }) => id === step)?.revision;
  await glopper.asking.move({ ...at, revision, status: 'done', note: 'Good', by: 'Theo', userType: 'person' });
}

test('a fork shows the stages below it as they are there, and the work below lists it', async () => {
  const id = await fork('paint', 'carve');

  goTo(id, '?step=sketch');
  await soon(() => expect(shown()).toMatch(/From Harbor lantern.*Done3.*Drawing.*Colors.*Notes/u));

  goTo(EXAMPLE.lantern, '?in=details');
  await soon(() => expect(shown()).toMatch(/Forks1.*Cracked lantern/u));
});

test('a fork waits while the stage below it is open, and says that it changed once it is done again', async () => {
  const id = await fork('sketch', 'sketch');
  glopper.save('assets/cracked/sketch.txt', 'With cracks');
  await glopper.asking.attach({ name: id, stage: 'sketch', files: ['assets/cracked/sketch.txt'], by: 'ann' });
  await approve(id);
  goTo(id, '?step=sketch&sub=main');
  await soon(() => expect(shown()).toMatch(/Done1.*sketch\.txt.*From.*Harbor lantern3.*Drawing/u));

  goTo(id, '?step=sketch&sub=validations');
  glopper.save('assets/props/lantern/sketch/notes.md', 'Taller');
  await soon(() => expect(shown()).toContain('Waiting for Sketch of Harbor lantern to finish.'));

  await approve(EXAMPLE.lantern);
  const changed = 'Sketch of Harbor lantern changed since this stage was last set to Done.';
  await soon(() => expect(shown()).toContain(changed));
});
