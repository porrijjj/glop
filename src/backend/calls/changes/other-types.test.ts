/** What a stage takes, once its extension says which types of files that is. */
import { expect, onTestFinished, test } from 'vitest';
import { EXTENSION, findsWith, bakery, put } from '#backend/calls/sample.ts';

/** A project whose stages take these, with a type of file that the extension brings itself. */
function bakeryTaking(...file_types: string[]) {
  const recipe = { id: 'recipe', name: 'Recipe', icon: 'text', endings: { '.txt': {} }, cover: true };
  const stages = EXTENSION.stages.map((stage) => Object.assign({ file_types }, stage));
  const made = bakery(findsWith('/made-up/cakes', { file_types: [recipe], stages }));
  onTestFinished(made.end);
  return made;
}

test('a stage only takes main files of its types, and any supporting ones', async () => {
  const { root, asking } = bakeryTaking('cakes/recipe', 'image');
  const { row } = await asking.add({
    type: 'asset',
    name: 'Tart',
    assetType: 'cake',
    folder: 'art/tart',
    by: 'ann',
  });
  const files = ['a.txt', 'b.md', 'c.whatever'];
  for (const file of files) put(root, `art/tart/${file}`, 'One');
  const tart = { name: row.id, stage: 'bake', by: 'ann' };
  await expect(asking.attach({ ...tart, files })).rejects.toThrow(
    'bake takes Recipe or image files, so nothing was attached. b.md and c.whatever can only be supporting files here (use --supporting)',
  );
  expect((await asking.show({ name: row.id })).workflow?.steps[0]?.files).toEqual([]);
  await asking.attach({ ...tart, files: ['a.txt'], supporting: ['b.md'] });
});

test('a type of file that is neither from Glopper nor from the extension is a mistake of the extension', async () => {
  const { asking } = bakeryTaking('markdwn');
  expect((await asking.project()).notices.join('\n')).toMatch(
    /Stage bake: unknown file type markdwn\. Use a built-in file type \(image, .*\), one this extension adds \(such as cakes\/recipe\), or one from an extension in needs/u,
  );
});
