import { expect, onTestFinished, test } from 'vitest';
import { filesOf, madeOf, PAGES, PROPERTIES } from '#backend/files/places.ts';
import { fill, lookAt, put, remove, taskNamed } from '#backend/files/sample.ts';
import { textsAside } from '#backend/files/texts-aside.ts';
import { Database } from './database.ts';
import { INSTALLED } from './sample-extension.ts';
import { RandomProject } from './sample.ts';
import { takeIn } from './take-in.ts';

test('what is read ahead for the first look is what it then reads as text, and nothing else', async () => {
  const { root } = new RandomProject(1);
  const db = new Database();
  onTestFinished(() => {
    db.close();
    remove(root);
  });
  const { id, place } = fill(root, (all) => all.record(taskNamed('Whisk'), { what: 'created', to: 'to-do' }));
  const others = [`${madeOf(place)}/film.mp4`, `${madeOf(place)}/work.json`, `${filesOf(place, id)}/notes.json`];
  for (const one of [...others, PAGES, PROPERTIES]) put(root, one, '{}');
  takeIn(db, root, INSTALLED());
  const read = db.all<[string]>('select place from texts where text is not null').flat();
  const ahead = await textsAside(root, lookAt(root).files.places, () => {});
  expect([...ahead.keys()].toSorted()).toEqual(read.toSorted());
});
