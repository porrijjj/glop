import { afterAll, expect, test } from 'vitest';
import type { Now } from '#backend/cache/now.ts';
import { Project } from '#backend/cache/project.ts';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import type { Change } from '#backend/files/change.ts';
import { shut } from '#backend/files/sample-shut.ts';
import { changeAlone } from '#backend/files/sample-change.ts';
import { fill, remove, taskNamed } from '#backend/files/sample.ts';
import { looksOf } from './sample-looks.ts';

const { root } = new RandomProject(1);
afterAll(() => {
  remove(root);
});
const add = (name: string) => (all: Change) => all.record(taskNamed(name), { what: 'created', to: 'to-do' });
const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();
const problems = ({ db, notices, say }: Now) =>
  [...notices.map(say), ...db.all<[string]>('select row from items').flat()].join();
const lookAt = async (project: Project, folder = root) => {
  await looksOf().all({ project, folder });
  return { names: project.ask(names), problems: project.ask(problems) };
};

test('what is in a folder that nobody may look into stays as it was, and nothing is saved there', async () => {
  const project = new Project('bakery', root, INSTALLED);
  const looks = looksOf();
  await changeAlone(root, add('Butter'));
  await looks.all({ project, folder: root });
  const open = shut(root, 'glopper/work');
  try {
    const now = await lookAt(project);
    expect(now.names).toContain('Butter');
    expect(now.problems).toContain('glopper/work: could not be opened');
    await expect(
      looks.save({ project, folder: root }, (_, all) => add('Yeast')(all), { again: () => lookAt(project) }),
    ).rejects.toThrow('glopper/work cannot be accessed');
  } finally {
    open();
  }
  expect((await lookAt(project)).problems).not.toContain('could not be opened');
  project.close();
});

test('nobody is told to delete a record because its events were never seen', async () => {
  const project = new Project('bakery', root, INSTALLED);
  const { place } = await changeAlone(root, add('Rye'));
  const open = shut(root, `${place}/activity`);
  try {
    const now = await lookAt(project);
    expect(now.problems).toContain(`${place}/activity: could not be opened`);
    expect(now.problems).not.toContain('delete the folder');
  } finally {
    open();
  }
  expect((await lookAt(project)).names).toContain('Rye');
  project.close();
});

test('nobody is told that the files of an asset are gone while nobody can open their folder', async () => {
  const other = new RandomProject(1).root;
  const project = new Project('bakery', other, INSTALLED);
  const closed = async () => {
    const open = shut(other, 'art/lantern-0');
    try {
      await looksOf().all({ project, folder: other });
      return project.ask(problems);
    } finally {
      open();
    }
  };
  const first = await closed();
  expect(first).toContain('art/lantern-0: could not be opened');
  expect(first).not.toContain('Could not locate');
  await looksOf().all({ project, folder: other });
  expect(project.ask(problems)).not.toContain('could not be opened');
  expect(await closed()).toContain('art/lantern-0: could not be opened');
  project.close();
  remove(other);
});

test('a file that nobody may read is only a problem of the asset that lists it', async () => {
  const other = new RandomProject(1).root;
  fill(other, add('Butter'));
  const file = 'art/lantern-0/base.txt';
  const open = shut(other, file);
  const project = new Project('bakery', other, INSTALLED);
  try {
    const now = await lookAt(project, other);
    expect(now.names).toContain('Butter');
    expect(now.problems).toContain(`Could not open ${file}`);
  } finally {
    open();
  }
  expect((await lookAt(project, other)).problems).not.toContain('Could not open');
  project.close();
  remove(other);
});
