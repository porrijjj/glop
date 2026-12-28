/** Wrong values that somebody wrote into a saved file by hand. Nothing is lost with one unsaid, and none is in the way of another change. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { bakery, INSTALLED, put } from '#backend/calls/sample.ts';
import { look, textsIn } from '#backend/files/look.ts';
import { copyFolder } from '#backend/files/sample.ts';

const { root, end, ...first } = bakery();
let { here, asking } = first;
afterAll(() => {
  here.close();
  end();
});

const CAKE = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
const [GOOD, WRONG] = ['https://a.example/wheat', 'htp://a.example/wheat'];
const why = `${WRONG} is not a valid web URL`;
const base = { name: CAKE, stage: 'bake', part: 'base' };

const placesWith = (text: string) =>
  [...look(root).files.keys()].filter((place) => place.endsWith('.json') && textsIn(root).text(place).includes(text));
/** Writes something else into every saved file that says this. Only a thorough first look finds an event that somebody changed. */
function rewrite(from: string, to: string): void {
  for (const place of placesWith(from)) put(root, place, textsIn(root).text(place).replaceAll(from, to));
  here.close();
  here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, { isThorough: true });
  asking = new Asking(here, 'bakery');
}
const textOf = async (name: string) => {
  const { id } = (await asking.show({ name })).row;
  const place = [...look(root).files.keys()].find(
    (one) => /\/(?:task|asset)\.json$/u.test(one) && one.includes(String(id)),
  );
  return { place: place ?? '', text: textsIn(root).text(place ?? '') };
};
const revisionOf = async (name: string, step: string) =>
  (await asking.show({ name })).asset?.steps.find(({ id }) => id === step)?.revision ?? '';

/** Hands in a file, passes it and has it approved. */
async function finish(step: { readonly part?: string }, file: string, fileInfo = {}): Promise<void> {
  const own = { name: CAKE, stage: 'bake', ...step };
  const { step: id } = await asking.handIn({ ...own, files: [file], by: 'ann', fileInfo });
  const judged = { ...own, revision: await revisionOf(CAKE, id) };
  if (step.part !== undefined)
    await asking.result({ ...judged, validation: 'taste', outcome: 'pass', finding: 'Sweet', evidence: ['photo.png'] });
  await asking.review({ ...judged, verdict: 'approved', finding: 'Good', by: 'Theo', userType: 'person' });
}

beforeAll(async () => {
  put(root, 'photo.png', 'Brown');
  await finish({ part: 'base' }, 'base.txt', { 'base.txt': { sources: [{ name: 'Flour', link: GOOD }] } });
  await finish({ part: 'top' }, 'top.txt');
  await finish({}, 'idea.txt');
  rewrite(GOOD, WRONG);
});

test('whatever goes on from what was said before names each wrong value that it leaves out, and changes none', async () => {
  const leftOut = [{ file: 'art/lantern-0/base.txt', why }];
  const before = placesWith(WRONG);
  expect(before).toHaveLength(1);
  expect(await asking.fork({ name: CAKE, stage: 'pack', folder: 'art/round' })).toMatchObject({ leftOut });
  copyFolder(root, 'art/lantern-0', 'art/copy');
  await here.look('bakery');
  expect(await asking.newId({ folder: 'art/copy' })).toMatchObject({
    leftOut: [{ file: 'art/copy/base.txt', why }],
  });
  expect((await asking.show({ name: 'copy' })).problems).toEqual([]);
  expect(await asking.live({ ...base, files: ['base.txt'] })).toMatchObject({ leftOut });
  put(root, 'art/lantern-0/base.txt', 'Rye');
  await here.look('bakery');
  expect(await asking.handIn({ ...base, files: ['base.txt'], by: 'ann' })).toMatchObject({ leftOut });
  expect(placesWith(WRONG)).toEqual(before);
  put(root, 'art/lantern-0/base.txt', 'Oat');
  await here.look('bakery');
  expect(await asking.handIn({ ...base, files: ['base.txt'], by: 'ann' })).toMatchObject({ leftOut: [] });
});

test('a wrong value stays as it is while something else changes, and only a change that adds one is refused', async () => {
  const { place, text } = await textOf(EGGS);
  const wrong = text
    .replace('"branch": null', '"branch": "eggs"')
    .replace('"pull-request": null', `"pull-request": "${WRONG}"`)
    .replace('"files": []', `"files": [\n    {\n      "link": "${WRONG}"\n    }\n  ]`);
  put(root, place, wrong);
  await here.look('bakery');
  await asking.set({ name: EGGS, rename: 'Buy ten eggs' });
  expect(textsIn(root).text(place)).toBe(wrong.replace(EGGS, 'Buy ten eggs'));
  await expect(asking.set({ name: 'Buy ten eggs', properties: { branch: null } })).rejects.toThrow(
    'also requires a branch',
  );
  await asking.set({ name: 'Buy ten eggs', properties: { 'pull-request': 'https://a.example/pull/3' } });
  expect((await asking.show({ name: 'Buy ten eggs' })).problems).toEqual([
    expect.stringContaining(`files.0.link: ${why}`),
  ]);
});

test('a result with a wrong address for its file keeps its outcome and its finding', async () => {
  const revision = await revisionOf(CAKE, 'base.bake');
  await asking.result({ ...base, revision, validation: 'taste', outcome: 'fail', finding: 'Bitter', file: 'base.txt' });
  rewrite('"file": "base.txt"', `"file": "${WRONG}"`);
  const { asset, problems } = await asking.show({ name: CAKE });
  expect(problems.join('\n')).toContain(`file: ${why}`);
  expect(JSON.stringify(asset?.steps.find(({ id }) => id === 'base.bake')?.validations)).toContain('Bitter');
});
