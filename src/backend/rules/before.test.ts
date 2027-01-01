import { expect, test } from 'vitest';
import { stagedTypesOf } from './staged-type.ts';
import { beforeOf } from './before.ts';
import type { Extension } from './shapes.ts';

const STAGES = ['mix', 'bake', 'pack'];
const BAKERY: Extension = {
  id: 'bakery',
  name: 'Bakery',
  stages: STAGES.map((id) => ({ id, name: id, goal: 'Do it.', done: 'It is done.', holds: 'several' })),
  types: [
    {
      id: 'cake',
      name: 'Cake',
      of: {
        id: 'assets/asset',
        many: 'assets',
        property: { id: 'assets/asset-type', name: 'Asset type' },
        files: 'project',
      },
      about: 'Round.',
      stages: STAGES,
      approval: { by: ['person'], open_results: 'block' },
    },
  ],
  properties: [],
  tools: [],
  validations: [],
};
const [CAKE] = stagedTypesOf(BAKERY).values();
if (!CAKE) throw new Error('the extension has a type');
const before = beforeOf(CAKE, {
  id: 'cake',
  name: 'Cake',
  type: 'bakery/cake',
  parts: [
    { id: 'base', name: 'Base' },
    { id: 'cream', name: 'Cream', parent: 'base' },
    { id: 'lid', name: 'Lid' },
    { id: 'sign', name: 'Sign' },
  ],
  steps: [
    ...STAGES.map((stage) => ({ stage })),
    ...['base', 'cream', 'lid'].map((part) => ({ part, stage: 'mix' })),
    { part: 'base', stage: 'bake' },
    { part: 'sign', stage: 'bake', after: ['lid.mix'] },
  ],
});

test.each([
  ['the whole', 'bake', ['mix', 'base.mix', 'cream.mix', 'lid.mix', 'base.bake', 'sign.bake']],
  ['a later stage, not of those long past', 'pack', ['bake', 'base.bake', 'sign.bake']],
  ['a part, not of those beside it', 'base.bake', ['mix', 'base.mix', 'cream.mix']],
  ['a part that says what it comes after', 'sign.bake', ['mix', 'lid.mix']],
])('the approvals that matter are found for %s', (_, key, expected) => {
  expect(new Set(before.get(key))).toEqual(new Set(expected));
});
