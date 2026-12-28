import { afterAll, expect, test } from 'vitest';
import * as formats from '#backend/files/formats.ts';
import * as places from '#backend/files/places.ts';
import { ANN, fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import { Database } from './database.ts';
import { changedSince, versionOf } from './notes.ts';
import { RandomProject } from './sample.ts';
import { INSTALLED, statusesWith } from './sample-extension.ts';
import { takeIn } from './take-in.ts';

const { root } = new RandomProject(1);
const db = new Database();
afterAll(() => {
  db.close();
  remove(root);
});

/** The kind and the name of each item that was saved after a version. */
const changedAfter = (version: string) =>
  db.all<[string, string]>(
    'select kind, name from items where n in (select value from json_each(?))',
    JSON.stringify(changedSince(db, version) ?? []),
  );

test('another name for a status or a user saves no event again', () => {
  fill(root, (all) => {
    const { place } = all.record('tasks', taskNamed('Whisk'), { what: 'created', to: 'doing' });
    all.happened('tasks', place, { what: 'set', property: 'assignee', value: ANN });
  });
  takeIn(db, root, INSTALLED());
  const version = versionOf(db);
  put(root, places.STATUSES, JSON.stringify({ format: formats.statuses.number, ...statusesWith('Baking') }));
  fill(root, (all) => {
    all.edit(formats.user, places.newUser('Ann', ANN), (now) => ({ ...now, name: 'Beth' }));
  });
  takeIn(db, root, INSTALLED());
  const changed = changedAfter(version);
  expect(changed).toContainEqual(['team', 'Beth']);
  expect(changed.filter(([kind]) => kind === 'activity')).toEqual([]);
});
