/** Files of a step that stay in a folder outside of the project. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { does } from '#backend/calls/list.ts';
import { bakery, INSTALLED } from '#backend/calls/sample.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { copyAll } from '#backend/files/sample-files.ts';
import { Studio } from '#backend/files/sample-outside.ts';
import { list } from '#backend/files/sample-types.ts';
import { calls } from '#calls/list.ts';

const studio = new Studio();
const { at, put } = studio;

/** A project in the studio for somebody whose own folder is `home`. */
function opened(folder: string, home: string, isThorough = false) {
  const finds = () => ({
    ...INSTALLED(),
    types: [list, ...INSTALLED().types],
    outside: studio.outsideOf(home),
  });
  const here = new Here([{ id: 'bakery', folder: at(folder) }], finds, at(home), { isThorough });
  const asking = new Asking(here, 'bakery');
  const working = new Working(asking);
  /** As in a command, which alone can name a file outside by its full path. */
  const attach = (takes: object) => does.attach(here, typing.parse({ ...takes, project: 'bakery' }));
  return { here, asking, attach, working, step: () => working.step(CAKE, 'base.bake') };
}
const showing = calls.comment.fromTerminal ?? calls.comment.takes;
const typing = calls.attach.fromTerminal ?? calls.attach.takes;
const CAKE = 'Lantern lantern-0';
const base = { name: CAKE, part: 'base', by: 'ann' };
const COLOR = 'Art:oak/color.txt';

const first = bakery();
for (const folder of ['Game', 'Other']) copyAll(first.root, at(folder));
first.end();
const ann = opened('Game', 'homes/ann');
const theo = opened('Game', 'homes/theo');
const other = opened('Other', 'homes/ann');

beforeAll(async () => {
  for (const place of ['Art/oak/color.txt', 'Theirs/oak/color.txt']) put(place, 'Brown');
  for (const { asking } of [ann, other]) {
    await asking.move({ ...base, status: 'in progress' });
    await asking.detach({ ...base, files: ['base.txt'] });
  }
});
afterAll(() => {
  for (const { here } of [ann, theo, other]) here.close();
  studio.end();
});

test('a file outside stays there with all that it needs, and the project only says what it calls that folder', async () => {
  put('Art/oak/pie.list', 'plate.txt ../wood.txt ../../Wood/bark.txt .keys/id.txt');
  for (const place of ['Art/oak/plate.txt', 'Art/wood.txt', 'Wood/bark.txt', 'Art/oak/.keys/id.txt']) put(place, place);
  const top = { ...base, part: 'top', files: [at('Art/oak/pie.list')] };
  const { outside, brought, lacking, workflow, step } = await ann.attach(top);
  expect(outside).toEqual([{ name: 'Art', folder: at('Art') }]);
  expect(brought).toEqual(['Art:oak/plate.txt', 'Art:wood.txt']);
  expect(lacking).toEqual([
    `Art:oak/pie.list needs ${at('Wood/bark.txt')}, which is outside ${at('Art')}. Move it into ${at('Art')}, then attach Art:oak/pie.list again`,
    expect.stringContaining('hidden files outside the project cannot be listed'),
  ]);
  expect(workflow?.steps.find(({ id }) => id === step)?.files).toMatchObject([
    { path: 'Art:oak/pie.list', name: 'pie.list', full: at('Art/oak/pie.list') },
  ]);
  const text = studio.saved('Game');
  expect(text).toContain('"path": "Art:oak/pie.list"');
  expect(text).toContain('"edition": 8');
  expect(text).not.toContain(studio.root.split(/[\\/]/u).at(-1));
  expect(await ann.asking.attach({ ...top, files: ['Art:oak/pie.list'] })).toMatchObject({ isNew: false, outside: [] });
  expect((await ann.asking.detach({ ...top, files: ['pie.list'] })).removed).toEqual(['Art:oak/pie.list']);

  await expect(ann.attach({ ...top, files: [at('color.txt')] })).rejects.toThrow('File not found');
  await expect(ann.attach({ ...top, files: ['Maps:sea.txt'] })).rejects.toThrow('not on this computer');
  await expect(ann.attach({ ...top, files: [at('Other/art/lantern-0/top.txt')] })).rejects.toThrow(
    'Move it into that folder first',
  );
});

test('what was approved stays so where nobody has the folder, and nothing new is before they choose it', async () => {
  const revision = await ann.working.send(base, [COLOR]);
  await theo.here.look('bakery');
  const away = { workflowProgress: 'in review', revision, files: [{ path: COLOR, state: 'not here' }] };
  expect(await theo.step()).toMatchObject(away);
  const why = `${COLOR} is in a folder that is not on this computer`;
  await expect(theo.working.taste(base, revision)).rejects.toThrow(why);
  await expect(theo.working.review(base, revision)).rejects.toThrow(why);

  await ann.working.taste(base, revision);
  await ann.working.review(base, revision);
  await theo.here.look('bakery');
  expect(await theo.step()).toMatchObject({ ...away, workflowProgress: 'done' });
  expect((await theo.asking.show({ name: CAKE })).problems).toEqual([]);
  await theo.asking.move({ ...base, status: 'in progress', note: 'Darker' });
  await expect(theo.asking.move({ ...base, status: 'in review' })).rejects.toThrow(why);

  await studio.choose('homes/theo', 'Game', 'Art', 'Theirs');
  await theo.here.look('bakery');
  expect((await theo.step())?.files[0]).not.toHaveProperty('state');
  await theo.asking.move({ ...base, status: 'in review' });
  await theo.working.taste(base, revision);
  await theo.working.review(base, revision);
  expect(await theo.step()).toMatchObject({ workflowProgress: 'done', revision });
});

test('two projects can have files in one folder, and each hears of a change there and loses only its own', async () => {
  await other.attach({ ...base, files: [at('Art/oak/color.txt')] });
  const revision = await other.working.send(base, [COLOR]);
  await other.working.taste(base, revision);
  await other.working.review(base, revision);
  put('Art/oak/color.txt', 'Dark brown');
  const progress = async (who: typeof ann) => {
    await who.here.look('bakery');
    return String((await who.step())?.workflowProgress);
  };
  expect([await progress(ann), await progress(other), await progress(theo)]).toEqual(['changed', 'changed', 'done']);

  put('Art/oak/color.txt', 'Brown');
  await studio.takeBack('homes/ann', 'Game');
  expect([await progress(ann), await progress(other)]).toEqual(['done', 'done']);
  expect((await ann.step())?.files).toMatchObject([{ state: 'not here' }]);
  expect((await other.step())?.files[0]).not.toHaveProperty('state');
});

/** In the other project, as in a command. */
const comment = (takes: object) =>
  does.comment(other.here, showing.parse({ name: 'Buy eggs lantern-0', by: 'ann', ...takes, project: 'bakery' }));

test('a comment copies what it shows from there, and leaves it where a program has to open it', async () => {
  put('Maps/sea.txt', 'Blue');
  const started = await comment({ files: [at('Maps/sea.txt')], program: 'Blender' });
  expect(started.comment.files).toMatchObject([
    { path: 'Maps:sea.txt', name: 'sea.txt', program: 'Blender', bytes: 4 },
  ]);
  expect(studio.outsideOf('homes/ann').map(({ name }) => name)).toContain('Maps');
  const shown = await comment({ files: ['Maps:sea.txt'] });
  expect(shown.comment.files?.[0]?.path).toMatch(/^glopper\/work\/.*\/sea\.txt$/u);
});

test('a page that stays open hears of a change there, which the system says nothing of', async () => {
  const stays = opened('Other', 'homes/ann', true);
  await stays.here.look('bakery');
  const before = await stays.here.version('bakery');
  put('Art/oak/color.txt', 'Light brown');
  await expect.poll(() => stays.here.version('bakery')).not.toBe(before);
  expect(await stays.step()).toMatchObject({ workflowProgress: 'changed' });
  stays.here.close();
});
