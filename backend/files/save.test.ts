import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import * as formats from './formats.ts';
import { onDisk, outline } from './look.ts';
import * as places from './places.ts';
import { readShared, readTask } from './read.ts';
import { ANN, addSample, addUser, HASH, newProject, put, read, remove, type Sample } from './sample.ts';
import { change } from './save.ts';

const root = newProject();
let sample: Sample;
beforeAll(() => {
  sample = change(root, (all) => {
    addUser(all, 'Ann', ANN);
    return addSample(root, all, 'lantern');
  });
});
afterAll(() => {
  remove(root);
});

/** Every file of the project with its text. */
const everything = () => {
  const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter(
    (one) => one.isFile() && !one.parentPath.includes(places.MADE),
  );
  return files.map((one) => [one.name, readFileSync(join(one.parentPath, one.name), 'utf8')]);
};

const eggs = () => places.textOf('tasks', sample.eggs.place);
const about = (words: string) => (now: formats.Task) => ({ ...now, about: words });

test.each([Number.NaN, Number.POSITIVE_INFINITY])(
  'what refuses a change, such as %d, leaves every file as it was',
  (value) => {
    const before = everything();
    const save = () => {
      change(root, (all) => {
        all.edit(formats.task, eggs(), about('Ten.'));
        const judged = { step: 'base.bake', hand_in: sample.handIn, revision: HASH, finding: 'Good.', data: { value } };
        all.happened('assets', sample.lantern.place, {
          what: 'validated',
          ...judged,
          validation: 'taste',
          outcome: 'pass',
        });
      });
    };
    expect(save).toThrow('data');
    expect(everything()).toEqual(before);
  },
);

test('a change that fails halfway is undone', () => {
  put(root, 'glop/tags/blocked', 'a file where a folder has to be');
  const before = everything();
  const save = () => {
    change(root, (all) => {
      all.edit(formats.task, eggs(), about('Ten.'));
      addUser(all, 'Bo');
      all.add(formats.marker, 'glop/tags/blocked/glop.json', { asset: sample.lantern.id });
    });
  };
  expect(save).toThrow('Nothing was saved');
  expect(everything()).toEqual(before);
  rmSync(join(root, 'glop/tags/blocked'));
});

test('nothing takes the place of what somebody else changed by hand at the same time', () => {
  const file = join(root, eggs());
  const mine = readFileSync(file, 'utf8').replace('Six of them.', 'Changed by hand.');
  const save = () => {
    change(root, (all) => {
      all.edit(formats.task, eggs(), about('Ten.'));
      writeFileSync(file, mine);
    });
  };
  expect(save).toThrow('Try again');
  expect(readFileSync(file, 'utf8')).toBe(mine);
});

test('a file with a name that is taken gets a number, and the same file is not copied again', () => {
  put(root, 'elsewhere/base.txt', 'another base');
  const copy = () => change(root, (all) => all.copy(join(root, 'elsewhere/base.txt'), 'art/lantern'));
  expect([copy(), copy()]).toEqual(['art/lantern/base-2.txt', 'art/lantern/base-2.txt']);
});

test('an event comes after the last one, whatever the clock says', () => {
  const later = places.eventAt(sample.milk.place, new Date('2100-01-01T00:00:00Z'), ANN);
  put(root, later, '{ "what": "moved", "to": "done" }');
  change(root, (all) => all.happened('tasks', sample.milk.place, { what: 'moved', to: 'to-do' }));
  const files = onDisk(root);
  const times = Array.from(outline(files).tasks.values(), (found) => readTask(files, found).value)
    .filter((task) => task?.id === sample.milk.id)
    .flatMap((task) => task?.events.map((one) => one.at.toISOString()));
  expect(times.slice(1)).toEqual(['2100-01-01T00:00:00.000Z', '2100-01-01T00:00:00.001Z']);
});

test('programs that save at the same moment lose nothing', async () => {
  const program = `
    import * as formats from '#backend/files/formats.ts';
    import { change } from '#backend/files/save.ts';
    for (let n = 0; n < 10; n += 1)
      change(process.argv[1], (all) => {
        all.edit(formats.properties, 'glop/properties.json', ({ properties }) => ({
          properties: [...properties, { id: 'p' + properties.length, name: 'P', kind: 'text' }],
        }));
      });`;
  put(root, places.PROPERTIES, '{ "properties": [] }');
  const run = () =>
    new Promise<number | null>((resolve) => {
      spawn(process.execPath, ['--input-type=module-typescript', '-e', program, root]).on('close', resolve);
    });
  expect(await Promise.all([run(), run(), run(), run()])).toEqual([0, 0, 0, 0]);
  expect(readShared(onDisk(root)).value.properties?.properties).toHaveLength(40);
}, 30_000);

test('what is wrong is named, and hides nothing else', () => {
  const conflict = '<<<<<<< one\n{}\n=======\n{}\n>>>>>>> other\n';
  put(root, 'glop/team/bo-zzzzzzzzzz.json', conflict);
  put(root, `glop/tasks/copy-${sample.milk.id}/task.json`, readFileSync(join(root, eggs()), 'utf8'));
  put(root, 'glop/tasks/gone-zzzzzzzzzz/activity/20260102-100000-000-zzzzzzzzzz.json', '{}');
  put(root, 'art/copy/glop.json', readFileSync(join(root, 'art/lantern/glop.json'), 'utf8'));
  const files = onDisk(root);
  const { tasks, problems } = outline(files);
  const shared = readShared(files);
  expect(problems.map((one) => one.place).toSorted()).toEqual(
    [
      sample.milk.place,
      `glop/tasks/copy-${sample.milk.id}`,
      'glop/tasks/gone-zzzzzzzzzz',
      'art/copy/glop.json',
      'art/lantern/glop.json',
    ].toSorted(),
  );
  expect([...tasks.keys()]).toEqual([sample.eggs.id]);
  expect(read(sample).asset?.folder).toBeUndefined();
  expect(shared.problems.filter((one) => one.why.includes('conflict')).map((one) => one.place)).toEqual([
    'glop/team/bo-zzzzzzzzzz.json',
  ]);
  expect([...shared.value.team.keys()]).toContain(ANN);
});
