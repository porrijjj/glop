// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { does, EXAMPLE, glopperWith } from '#page/testing/glopper.ts';
import { soon } from '#page/testing/soon.ts';
import { openPage } from './open.tsx';

const shown = () => document.querySelector('dialog')?.textContent;
const isComing = () => document.querySelector('dialog [aria-busy="true"]') !== null;
const goTo = (id: string, inside = '') => {
  location.hash = `#/overview/assets?over=${encodeURIComponent(`record/${id}${inside}`)}`;
};

const { show } = does;
let glopper: Awaited<ReturnType<typeof glopperWith>>;
let ends: (() => unknown)[];
beforeEach(async () => {
  vi.spyOn(does, 'show'); // before Glopper starts, or a test comes too late to change it
  glopper = await glopperWith();
  await glopper.asking.add({ type: 'user', name: 'Ann', userType: 'person' });
  const { calls, end } = await glopper.start();
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  ends = [openPage(page, calls), end, glopper.close];
});
afterEach(async () => {
  vi.restoreAllMocks();
  for (const end of ends) await end();
});

/** Another lantern from the Sketch of that of the harbor. */
async function fork(): Promise<string> {
  const takes = {
    name: EXAMPLE.lantern,
    stage: 'carve',
    called: 'Cracked lantern',
    folder: 'assets/cracked',
    properties: { 'requested-by': 'ann' },
    by: 'ann',
  };
  return (await glopper.asking.fork(takes)).row.id;
}

/** Its Sketch, by somebody who made none of it. */
async function approve(name: string): Promise<void> {
  const at = { name, stage: 'sketch' };
  const { step } = await glopper.asking.move({ ...at, status: 'in review', by: 'ann' });
  const { workflow } = await glopper.asking.show({ name });
  const revision = workflow?.steps.find(({ id }) => id === step)?.revision;
  await glopper.asking.move({ ...at, revision, status: 'done', note: 'Good', by: 'Theo' });
}

test('a stage that only uses another one shows that as it is there, and the other asset lists who uses it', async () => {
  const id = await fork();

  goTo(id, '?step=sketch');
  await soon(() => expect(shown()).toMatch(/From Harbor lantern.*Done3.*Drawing.*Colors.*Notes/u));

  goTo(EXAMPLE.lantern, '?in=details');
  await soon(() => expect(shown()).toMatch(/Used by1.*Cracked lantern/u));
});

test('a stage with files of its own shows both, waits while the other is open, and says that it changed after that', async () => {
  const id = await fork();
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

  glopper.save('assets/cracked/sketch.txt', 'With more cracks');
  const both = 'Changed since this stage was last set to Done: sketch.txt, Sketch of Harbor lantern.';
  await soon(() => expect(shown()).toContain(both));
});

test('a used stage says whom it is from while that is still coming, and why there is nothing once that is Invalid', async () => {
  const id = await fork();
  await glopper.asking.addPart({ name: id, part: 'Ring', stages: ['sketch'] });
  await glopper.asking.plan({ name: id, stage: 'sketch', part: 'Ring', uses: [EXAMPLE.lantern] });
  const late = Promise.withResolvers<null>();
  const waits = new Map([[EXAMPLE.lantern, late.promise]]);
  vi.mocked(does.show).mockImplementation(async (here, takes) => {
    await waits.get(takes.name);
    return show(here, takes);
  });

  for (const [inside, says] of [
    ['?step=build', /From Harbor lantern/u],
    ['?step=sketch', /From\s*Harbor lantern/u],
    ['?step=sketch&sub=parts', /Ring/u],
  ] as const) {
    goTo(id, inside);
    await soon(() => expect([shown(), isComing()]).toEqual([expect.stringMatching(says), true]));
    expect(shown()).not.toContain('No files yet');
  }
  late.resolve(null);
  await soon(() => expect(isComing()).toBe(false));

  const place = 'glopper/work/2026-02/harbor-lantern-s8ppdvd837/work.json';
  const work = readFileSync(`example/game/${place}`, 'utf8');
  glopper.save(place, work.replace('"stage": "sketch"', '"stage": "sketch", "after": ["build"]'));
  await soon(() => expect(shown()).toContain('Harbor lantern is Invalid'));
  goTo(id, '?step=sketch');
  await soon(() =>
    expect(shown()).toMatch(/From.*Harbor lantern.*Nothing to show here while Harbor lantern is Invalid/u),
  );
});

test('a stage shows whatever its files are made with, also what another one uses in turn, and says that it no longer uses it', async () => {
  const first = await fork();
  const [one, two] = ['assets/cracked/sketch.txt', 'assets/broken/sketch.txt'];
  glopper.save(one, 'With cracks');
  await glopper.asking.attach({ name: first, stage: 'sketch', files: [one], by: 'ann' });
  await approve(first);
  const properties = { 'requested-by': 'ann' };
  const takes = {
    name: first,
    stage: 'carve',
    called: 'Broken lantern',
    folder: 'assets/broken',
    by: 'ann',
    properties,
  };
  const { id } = (await glopper.asking.fork(takes)).row;
  glopper.save(two, 'In pieces');
  await glopper.asking.attach({ name: id, stage: 'sketch', files: [two], by: 'ann' });
  await approve(id);
  goTo(id, '?step=sketch');
  await soon(() => expect(shown()).toMatch(/sketch\.txt.*From.*Cracked lantern1.*From.*Harbor lantern3.*Drawing/u));

  await glopper.asking.plan({ name: id, stage: 'sketch', uses: [] });
  goTo(id, '?step=sketch&sub=validations');
  await soon(() => expect(shown()).toContain('What it uses changed since this stage was last set to Done.'));
});
