import { expect, test } from 'vitest';
import { property } from '#backend/files/property.ts';
import { onCard } from '#backend/rules/definitions.ts';
import { inTerminal } from '#backend/rules/sentence.ts';
import { setupWith } from './sample-extension.ts';

type Types = Record<string, unknown>;
const TASK = { 'tasks/task': 'saved' };
/** What each other property here can name. */
const AROUND = [
  { id: 'crew', name: 'Crew', kind: 'user', types: TASK, several: ['tasks/task'] },
  { id: 'size', name: 'Size', kind: 'number', types: TASK },
  { id: 'mood', name: 'Mood', kind: 'choice', types: TASK, choices: [{ id: 'good', name: 'Good' }] },
];
const LAYERS = { id: 'layers', name: 'Layers', kind: 'number', types: TASK };

const inProject = (...own: object[]) =>
  setupWith(
    [...AROUND, ...own].map((said) => property.parse(said)),
    [{ ...property.parse(LAYERS), id: 'cakes/layers', extension: 'cakes' }],
  );
const one = (kind: string, types: Types, more: object = {}) => ({ id: 'mine', name: 'Mine', kind, types, ...more });
const count = (look: object) => one('number', { user: { count: look } });

test.each<[object, string]>([
  [count({ by: 'team' }), 'uses unknown property team'],
  [count({ by: 'cakes/eggs' }), 'uses unknown property eggs from extension cakes'],
  [count({ by: 'pies/eggs' }), 'Extension pies isn’t installed'],
  [count({ by: 'size' }), 'cannot use by size because Size does not hold a user'],
  [count({ by: 'crew', through: 'tasks/epic' }), 'types.user: count: use exactly one of by, through, or in'],
  [
    count({ by: 'crew', filter: { size: '3' } }),
    'cannot filter by Size because only choice, user, and record properties can be filtered',
  ],
  [count({ by: 'crew', filter: { mood: 'bad' } }), 'uses unknown value bad for Mood'],
  [
    count({ by: 'crew', filter: { crew: 'me' } }),
    'cannot filter by me because a calculated property has the same value for everyone',
  ],
  [count({ by: 'crew', filter: { manager: '' } }), 'cannot filter by Manager because a task does not have it'],
  [count({ in: 'steps' }), 'cannot use steps because a user does not have any'],
  [one('text', { user: { count: { by: 'crew' } } }), 'count requires kind number'],
  [
    one('text', { user: { sum: { by: 'crew' } } }),
    'types.user: use "saved", "itself", or an object with count, share, or values',
  ],
  [
    one('number', { user: { values: { by: 'crew', property: 'size' } } }),
    'can have several values for a user, so add user to several',
  ],
  [
    one('number', { user: { values: { by: 'crew', property: 'mood' } } }, { several: ['user'] }),
    'takes Mood, so use kind choice',
  ],
  [
    one('share', { user: { share: { by: 'crew', done: { mood: 'good' }, property: 'size' } } }),
    'cannot use Size because its kind is number. Use a property of kind share',
  ],
  [
    one('number', { event: 'saved' }),
    'types.event: only work and user can have saved values. Calculate the value or remove this type',
  ],
  [
    one('number', { tool: { count: { by: 'crew' } } }),
    'types.tool: no record references a tool, so nothing can be calculated for it. Remove it',
  ],
  [
    one(
      'number',
      {
        'assets/asset': { values: { through: 'tasks/epic', property: 'mine' } },
        'tasks/epic': { values: { through: 'tasks/epic', property: 'mine' } },
      },
      { several: ['assets/asset'] },
    ),
    'is calculated from itself. Remove this reference',
  ],
])('a wrong definition is one sentence, and the others still work: %j', (wrong, why) => {
  const { notices, calculations } = inProject(wrong, { ...count({ by: 'crew' }), id: 'right', name: 'Right' });
  expect(notices.map(inTerminal)).toEqual([expect.stringContaining(`glopper/properties.json: Property Mine: ${why}`)]);
  const own = new Set(calculations.map((right) => right.property));
  expect(own.has('right')).toBe(true);
  expect(own.has('mine')).toBe(false);
});

test('a status that is taken from others is never where a record itself stands', () => {
  const taken = one('choice', { 'tasks/task': { values: { through: 'tasks/epic', property: 'status' } } });
  const { collections } = inProject(taken);
  const tasks = collections.all.get('tasks');
  expect(tasks?.slots['tasks/task']?.facts).not.toContain('mine');
  expect(tasks?.inTable).toContain('mine');
  const mine = tasks?.properties.find(({ id }) => id === 'mine');
  expect(mine?.choices).toContainEqual(expect.objectContaining({ tone: 'blue' }));
});

test('a number is a column of every list that has it, and on no card', () => {
  const { collections } = inProject(count({ by: 'crew' }), {
    ...one('number', { 'tasks/task': 'saved' }),
    id: 'copies',
  });
  const numbers = new Set(collections.properties.filter(({ kind }) => kind === 'number').map(({ id }) => id));
  expect([...numbers].toSorted()).toEqual(expect.arrayContaining(['comments', 'copies', 'mine', 'open-work']));
  const ofRecords = [...collections.all.values()].filter(({ happened }) => happened !== true);
  for (const { properties, slots, inTable = [] } of ofRecords) {
    expect(
      Object.values(slots)
        .flatMap(onCard)
        .filter((id) => numbers.has(id)),
    ).toEqual([]);
    const own = properties.filter(({ id }) => numbers.has(id)).map(({ id }) => id);
    expect(inTable).toEqual(expect.arrayContaining(own));
  }
});
