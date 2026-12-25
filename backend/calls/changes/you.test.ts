import { afterEach, beforeEach, expect, test } from 'vitest';
import { INSTALLED } from '#backend/cache/sample-area.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import { ANN, addProject, newProject, put, remove } from '#backend/files/sample.ts';
import { look, textsIn } from '#backend/files/look.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';

/** Two projects, and a folder for whoever uses this computer. */
function computer() {
  const [{ root: bakery }, cafe, home] = [new RandomProject(1), newProject(), newProject()];
  addProject(cafe);
  put(cafe, 'glop/statuses.json', textsIn(bakery).text('glop/statuses.json'));
  const folders = [bakery, cafe].map((folder, at) => ({ id: ['bakery', 'cafe'][at] ?? '', folder }));
  const here = new Here(folders, INSTALLED, home);
  return {
    here,
    bakery: new Asking(here, 'bakery'),
    cafe: new Asking(here, 'cafe'),
    folders: { bakery, cafe },
    end: () => {
      here.close();
      [bakery, cafe, home].forEach(remove);
    },
  };
}
let its: ReturnType<typeof computer>;
beforeEach(() => {
  its = computer();
});
afterEach(() => {
  its.end();
});

const teamOf = (root: string) => [...look(root).keys()].filter((place) => place.startsWith('glop/team/'));

test('you are the same user in every project, and on a team from the first thing you write there', async () => {
  const { bakery, cafe, folders } = its;
  expect((await cafe.project()).you).toBeNull();
  const { faces } = await bakery.faces({ name: 'Theo' });
  const { you } = await bakery.you({ name: 'Theo', color: 'teal' });
  expect(faces).toContainEqual(you.face);
  const shown = await Promise.all([bakery.projects(), bakery.project(), cafe.project()]);
  expect(shown.map((one) => one.you)).toEqual([you, you, you]);
  expect([(await cafe.project()).users, teamOf(folders.cafe)]).toEqual([[], []]);
  const { row } = await cafe.add({ type: 'task', name: 'Grind beans', requestedBy: 'theo', by: you.id });
  expect(row.name).toBe('Grind beans');
  expect((await cafe.project()).users).toEqual([you]);
  expect(teamOf(folders.cafe)).toEqual([`glop/team/${you.id}.json`]);
  expect(JSON.parse(textsIn(folders.cafe).text(`glop/team/${you.id}.json`))).toEqual({
    name: 'Theo',
    type: 'person',
    about: null,
    manager: null,
    color: 'teal',
    deleted: false,
  });
});

test('somebody who is on a team goes on as the same user, and a new name is only for other projects', async () => {
  const { bakery, cafe } = its;
  const { people } = await bakery.people();
  expect(people).toMatchObject([{ id: ANN, name: 'Ann', projects: ['Bakery'] }]);
  await bakery.you({ as: 'ann' });
  const { you } = await bakery.you({ name: 'Ann Miller' });
  expect(you).toMatchObject({ id: ANN, name: 'Ann Miller' });
  expect([(await bakery.project()).you?.name, (await cafe.project()).you?.name]).toEqual(['Ann', 'Ann Miller']);
});

test('what others write in a project does not add you, also when somebody there is called the same', async () => {
  const { bakery, folders } = its;
  const { you } = await bakery.you({ name: 'ann' });
  const before = teamOf(folders.bakery);
  await bakery.comment({ name: 'Buy eggs lantern-0', text: 'Six', by: 'Ann' });
  await expect(bakery.comment({ name: 'Buy eggs lantern-0', text: 'Ten', by: you.id })).rejects.toThrow(
    'Another user of Bakery is called Ann already',
  );
  expect(teamOf(folders.bakery)).toEqual(before);
});
