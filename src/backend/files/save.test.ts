import { execFile } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import * as formats from './formats.ts';
import * as places from './places.ts';
import { readRecord, readShared } from './read.ts';
import { changeAlone } from './sample-change.ts';
import { ANN, addProject, addSample, addUser, HASH, newProject, put, read, remove, type Sample } from './sample.ts';
import { lookAt } from './sample-look.ts';

const root = newProject();
let sample: Sample;
beforeAll(async () => {
  addProject(root);
  sample = await changeAlone(root, (all) => {
    addUser(all, 'Ann', ANN);
    return addSample(root, all, 'lantern');
  });
});
afterAll(() => {
  remove(root);
});

/** Every file of the project with its text, and every folder. */
const everything = () => {
  const found = readdirSync(root, { recursive: true, withFileTypes: true }).filter(
    (one) => !join(one.parentPath, one.name).includes(places.MADE),
  );
  return found.map((one) => [
    one.name,
    one.isFile() ? readFileSync(join(one.parentPath, one.name), 'utf8') : 'a folder',
  ]);
};

const eggs = () => places.textOf(sample.eggs.place);
const about = (words: string) => (now: formats.ByHandWork) => ({ ...now, about: words });

test.each([Number.NaN, Number.POSITIVE_INFINITY])(
  'what refuses a change, such as %d, leaves every file as it was',
  async (value) => {
    const before = everything();
    const save = () =>
      changeAlone(root, (all) => {
        all.edit(formats.byHand, eggs(), about('Ten.'));
        const judged = { step: 'base.bake', about: { files: HASH }, finding: 'Good.', data: { value } };
        all.happened(sample.lantern.place, {
          what: 'validated',
          ...judged,
          validation: 'taste',
          outcome: 'pass',
        });
      });
    await expect(save).rejects.toThrow('data');
    expect(everything()).toEqual(before);
  },
);

test('nothing is changed in a project that another Glopper saved, or while nobody can read what it says', async () => {
  const says = readFileSync(join(root, places.PROJECT), 'utf8');
  const before = everything();
  const saving = (project: string) => () => {
    put(root, places.PROJECT, project);
    return changeAlone(root, (all) => {
      all.edit(formats.byHand, eggs(), about('Ten.'));
    });
  };
  const newer = JSON.stringify({ format: 9, edition: 9, new: true });
  await expect(saving(newer)).rejects.toThrow('This project requires a newer version of Glopper');
  await expect(saving(`<<<<<<< one\n${newer}\n=======\n${says}\n>>>>>>> other\n`)).rejects.toThrow(
    'contains Git merge conflict markers',
  );
  await expect(saving(says.replace('"format": 1', '"format": 2'))).rejects.toThrow(
    'project.json: requires a newer version of Glopper',
  );
  put(root, places.PROJECT, says);
  expect(everything()).toEqual(before);
});

test.each([
  ['"format": 5', 'requires a newer version of Glopper; update Glopper'],
  ['"format": 0', 'uses an older format that this version of Glopper cannot read'],
  ['"other": 1', 'missing format; expected format 4'],
])('a file with %s is refused for that alone, and nothing else is', (says, why) => {
  const place = places.textOf(sample.milk.place);
  const before = readFileSync(join(root, place), 'utf8');
  put(root, place, before.replace('"format": 4', says).replace('"name"', '"called"'));
  const { files, found: all } = lookAt(root);
  const { records, problems } = all;
  const wrong = [...records.values()].flatMap((one) => readRecord(files, one).problems);
  put(root, place, before);
  expect([...problems, ...wrong]).toEqual([{ place, why, isLost: true }]);
});

test('a change that fails halfway is undone', async () => {
  put(root, 'glopper/blocked', 'a file where a folder has to be');
  const before = everything();
  const save = () =>
    changeAlone(root, (all) => {
      all.edit(formats.byHand, eggs(), about('Ten.'));
      addUser(all, 'Bo');
      all.add(formats.marker, 'glopper/blocked/glopper.json', { work: sample.lantern.id });
    });
  await expect(save).rejects.toThrow('Nothing was saved');
  expect(everything()).toEqual(before);
  rmSync(join(root, 'glopper/blocked'));
});

test('a file with a name that is taken gets a number, and the same file is not copied again', async () => {
  put(root, 'elsewhere/base.txt', 'another base');
  const copy = () => changeAlone(root, (all) => all.copy(join(root, 'elsewhere/base.txt'), 'art/lantern'));
  expect([await copy(), await copy()]).toEqual(['art/lantern/base-2.txt', 'art/lantern/base-2.txt']);
});

/** Puts a move into the project as if another computer had saved it this much later than now. */
function movedLater(hours: number, id: string): string {
  const place = places.eventAt(sample.milk.place, new Date(Date.now() + hours * 3_600_000), id);
  put(root, place, '{ "format": 3, "what": "moved", "to": "done" }');
  return place;
}
const milk = () => {
  const { files, found } = lookAt(root);
  const one = found.records.get(sample.milk.id);
  if (!one) throw new Error('The sample is gone');
  return readRecord(files, one);
};
const moveMilk = () => changeAlone(root, (all) => all.happened(sample.milk.place, { what: 'moved', to: 'to-do' }));

test('an event comes after the last one, but nothing comes after one from the future', async () => {
  movedLater(1, 'wwwwwwwwww');
  const id = await moveMilk();
  const events = milk().value?.events;
  expect(events?.map((one) => one.id)).toEqual([expect.any(String), sample.said, 'wwwwwwwwww', id]);
  expect(Date.now() - Number(events?.at(-1)?.at)).toBeLessThan(60_000); // it still says when it really happened
  const late = movedLater(24 * 365, 'xxxxxxxxxx');
  await expect(moveMilk).rejects.toThrow(/^Nothing was saved because of .* timestamp is in the future/u);
  expect(milk().problems.map((one) => one.place)).toEqual([late]);
  rmSync(join(root, late));
});

test('two changes that Git put together can break a rule, which stops no other change and can be corrected', async () => {
  const place = places.textOf(sample.milk.place);
  const before = readFileSync(join(root, place), 'utf8');
  put(root, place, before.replace('"pull-request": null', '"pull-request": "https://example.org/pull/3"'));
  const { value, problems } = milk();
  expect([value?.text.name, problems.map((one) => one.why)]).toEqual([
    'Buy milk lantern',
    ['properties: a pull request also requires a branch'],
  ]);
  const edit = (words: Partial<formats.ByHandWork>) => () =>
    changeAlone(root, (all) => {
      all.edit(formats.byHand, place, (now) => ({ ...now, ...words }));
    });
  const propertiesWith = (pull: string | null) => ({ ...value?.text.properties, 'pull-request': pull });
  const broken = readFileSync(join(root, place), 'utf8');
  await edit({ name: 'Buy oat milk' })();
  expect(readFileSync(join(root, place), 'utf8')).toBe(broken.replace('Buy milk lantern', 'Buy oat milk'));
  await edit({ name: 'Buy milk lantern', properties: propertiesWith(null) })();
  expect(readFileSync(join(root, place), 'utf8')).toBe(before);
  await expect(edit({ properties: propertiesWith('https://example.org/pull/3') })).rejects.toThrow(
    'also requires a branch',
  );
});

test('what a stopped program left halfway is undone by the next change', async () => {
  mkdirSync(join(root, 'art/empty'));
  const before = everything();
  const program = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    const { renameSync } = fs;
    fs.renameSync = (from, to) => {
      renameSync(from, to);
      if (to.endsWith('work.json')) process.kill(process.pid, 'SIGKILL');
    };
    syncBuiltinESMExports();
    const formats = await import('#backend/files/formats.ts');
    const { changeAlone } = await import('#backend/files/sample-change.ts');
    await changeAlone(process.argv[1], (all) => {
      all.copy(process.argv[1] + '/glopper/project.json', 'art/empty/new/deep');
      all.edit(formats.byHand, process.argv[2], (now) => ({ ...now, about: 'Ten.' }));
      all.happened(process.argv[3], { what: 'moved', to: 'done' });
    });`;
  await running(program, eggs(), sample.eggs.place);
  expect(everything()).not.toEqual(before);
  await changeAlone(root, () => {});
  expect(everything()).toEqual(before);
});

test('a new file is never half written, also where one file cannot have two names', async () => {
  const before = everything();
  const program = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    fs.linkSync = () => {
      throw new Error('This disk has no links');
    };
    fs.copyFileSync = (_, to) => {
      fs.writeFileSync(to, '{ "what": ');
      process.kill(process.pid, 'SIGKILL');
    };
    syncBuiltinESMExports();
    const { changeAlone } = await import('#backend/files/sample-change.ts');
    await changeAlone(process.argv[1], (all) => all.happened(process.argv[2], { what: 'moved', to: 'done' }));`;
  expect(await running(program, sample.eggs.place)).toBe(0);
  const added = everything().filter(([name]) => !before.some(([known]) => known === name));
  expect(added.map(([, text]) => text?.trim())).toEqual([expect.stringMatching(/^\{.*"done".*\}$/su)]);
});

/** Runs a program of its own on the project, and gives 0, or with what it ended and what it said. */
const running = (program: string, ...words: readonly string[]) =>
  new Promise<number | string>((resolve) => {
    const how = [
      '--import',
      import.meta.resolve('./no-disk-waits.ts'),
      '--input-type=module-typescript',
      '-e',
      program,
    ];
    execFile(process.execPath, [...how, root, ...words], (error, _, said) => {
      resolve(error ? `${error.code ?? error.signal}: ${said}` : 0);
    });
  });

test('a file that another program has open for a moment keeps nothing from being saved', async () => {
  const program = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    const { renameSync } = fs;
    const refused = new Set();
    fs.renameSync = (from, to) => {
      if (refused.has(from)) return renameSync(from, to);
      refused.add(from);
      throw Object.assign(new Error('Somebody has it open'), { code: 'EBUSY' });
    };
    syncBuiltinESMExports();
    const { changeAlone } = await import('#backend/files/sample-change.ts');
    await changeAlone(process.argv[1], (all) => {
      all.make('art/one.txt', 'One.');
      all.make('art/two.txt', 'Two.');
    });`;
  expect(await running(program)).toBe(0);
  expect(everything()).toEqual(
    expect.arrayContaining([
      ['one.txt', 'One.'],
      ['two.txt', 'Two.'],
    ]),
  );
});

test('programs that save at the same moment lose nothing', async () => {
  const program = `
    import * as formats from '#backend/files/formats.ts';
    import { lineUp } from '#backend/calls/patience.ts';
    import { change } from '#backend/files/save.ts';
    import { storageOf } from '#backend/storage/storage-of.ts';
    for (let n = 0; n < 10; n += 1)
      await lineUp(process.argv[1], (line) => change({ root: process.argv[1], asks: storageOf(process.argv[1]) }, (all) => {
        all.edit(formats.properties, 'glopper/properties.json', ({ properties }) => ({
          properties: [...properties, { id: 'p' + properties.length, name: 'P', types: { 'tasks/task': 'saved' }, kind: 'text' }],
        }));
      }, line));`;
  put(root, places.PROPERTIES, '{ "format": 3, "properties": [] }');
  const run = () => running(program);
  expect(await Promise.all([run(), run(), run(), run()])).toEqual([0, 0, 0, 0]);
  expect(readShared(lookAt(root).files).value.properties?.properties).toHaveLength(40);
}, 30_000);

test('what is wrong is named, and hides nothing else', () => {
  const conflict = '<<<<<<< one\n{}\n=======\n{}\n>>>>>>> other\n';
  put(root, 'glopper/team/bo-zzzzzzzzzz.json', conflict);
  put(root, `glopper/work/copy-${sample.milk.id}/work.json`, readFileSync(join(root, eggs()), 'utf8'));
  put(root, 'glopper/work/gone-zzzzzzzzzz/activity/20260102-100000-000-zzzzzzzzzz.json', '{}');
  put(root, 'art/copy/glopper.json', readFileSync(join(root, 'art/lantern/glopper.json'), 'utf8'));
  expect(() => places.partAt(sample.lantern.place, 'aux')).toThrow('reserved file name on Windows');
  put(root, 'glopper/work/half-xxxxxxxxxx/work.json', readFileSync(join(root, eggs()), 'utf8'));
  const { files, found: all } = lookAt(root);
  const { records, problems } = all;
  const half = [records.get('xxxxxxxxxx')].filter((found) => found !== undefined);
  const shared = readShared(files);
  expect(problems.map((one) => one.place).toSorted()).toEqual(
    [
      sample.milk.place,
      `glopper/work/copy-${sample.milk.id}`,
      'glopper/work/gone-zzzzzzzzzz',
      'art/copy/glopper.json',
      'art/lantern/glopper.json',
    ].toSorted(),
  );
  expect([...records.keys()].toSorted()).toEqual([sample.eggs.id, sample.lantern.id, 'xxxxxxxxxx'].toSorted());
  expect(half.flatMap((found) => readRecord(files, found).problems).map((one) => one.place)).toEqual([
    'glopper/work/half-xxxxxxxxxx',
  ]);
  expect(read(sample).asset?.folder).toBeUndefined();
  expect(shared.problems.filter((one) => one.why.includes('conflict')).map((one) => one.place)).toEqual([
    'glopper/team/bo-zzzzzzzzzz.json',
  ]);
  expect([...shared.value.users.keys()]).toContain(ANN);
});
