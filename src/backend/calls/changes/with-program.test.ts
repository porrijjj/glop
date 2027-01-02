/** Files that somebody can start: with the program that opens them, or because they are one. */
import { afterAll, expect, test } from 'vitest';
import { bakery, put } from '#backend/calls/sample.ts';
import { WITH_PROGRAM } from '#backend/files/edition.ts';
import { PROJECT } from '#backend/files/places.ts';
import { lookAtOnce, textsIn } from '#backend/files/sample-files.ts';

const { root, asking, end } = bakery();
afterAll(end);

const project = () => textsIn(root).text(PROJECT);
const saved = () => [...lookAtOnce(root).files.keys()].filter((place) => place.includes('dock'));

test('the file of a comment stays where it is in the project, and only the name of the program is saved', async () => {
  put(root, 'maps/dock.blend', 'BLENDER');
  const on = { name: 'Buy eggs lantern-0', by: 'ann', program: 'Blender', files: ['maps/dock.blend'] };
  const asked = (other: object) => asking.comment({ ...on, ...other });
  await expect(asked({ program: 'C:/Tools/blender.exe' })).rejects.toThrow('use only the program’s name');
  await expect(asked({ program: 'Blender\u202E' })).rejects.toThrow('use only the program’s name');
  await expect(asked({ files: undefined, text: 'Look' })).rejects.toThrow('exactly one project file');
  await expect(asked({ files: ['maps/dock.blend', 'maps/sea.blend'] })).rejects.toThrow('exactly one project file');
  await expect(asked({ files: ['https://docks.example'] })).rejects.toThrow('exactly one project file');
  await expect(asked({ files: ['maps/sea.blend'] })).rejects.toThrow('File not found');
  await expect(asked({ files: ['../dock.blend'] })).rejects.toThrow('project');

  const { comment } = await asking.comment({ ...on, id: 'bcdfghjk23' });
  expect(comment.files).toMatchObject([{ path: 'maps/dock.blend', name: 'dock.blend', program: 'Blender' }]);
  expect(saved()).toEqual([]);
  expect(project()).toContain(`"edition": ${WITH_PROGRAM}`);
  const again = await asking.comment({ ...on, id: 'bcdfghjk23' });
  expect(again.comment.files).toEqual(comment.files);
});

test('a file of a stage keeps its program when somebody says something else about it', async () => {
  put(root, 'art/lantern-0/dock.blend', 'BLENDER');
  const top = { name: 'Lantern lantern-0', part: 'top', stage: 'bake', by: 'ann', supporting: ['dock.blend'] };
  await asking.attach({ ...top, program: 'Blender' });
  const { workflow, step } = await asking.attach({ ...top, fileInfo: { 'dock.blend': { note: 'Wider' } } });
  expect(workflow?.steps.find(({ id }) => id === step)?.supporting).toMatchObject([
    { path: 'art/lantern-0/dock.blend', program: 'Blender', info: { note: 'Wider' } },
  ]);
});

test('a program that the project builds stays where it is, and somebody can start it there', async () => {
  put(root, 'Build/Harbor.exe', 'GAME');
  put(root, 'art/lantern-0/Lamp.exe', 'LAMP');
  for (const name of ['Buy eggs lantern-0', 'Lantern lantern-0']) {
    const { comment } = await asking.comment({ name, by: 'ann', files: ['Build/Harbor.exe'] });
    expect(comment.files).toMatchObject([{ path: 'Build/Harbor.exe', starts: true }]);
  }
  const top = { name: 'Lantern lantern-0', part: 'top', stage: 'bake', by: 'ann' };
  const { workflow, step } = await asking.attach({ ...top, files: ['Lamp.exe'] });
  expect(workflow?.steps.find(({ id }) => id === step)?.files).toMatchObject([{ name: 'Lamp.exe', starts: true }]);
});
