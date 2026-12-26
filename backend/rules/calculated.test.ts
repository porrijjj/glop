import { expect, test } from 'vitest';
import { calculate, openWork, type Row } from './calculated.ts';

const asset = (id: string, status: Row['status'], ...steps: { workflow: string; by: string }[]): Row => {
  return { id, type: 'asset', status: status ?? null, detail: { steps } };
};
const PEOPLE = ['maker', 'next', 'before', 'idle'];
const ASSETS = [
  asset(
    'lantern',
    { id: 'in review', category: 'in-progress' },
    { workflow: 'done', by: 'before' },
    { workflow: 'in review', by: 'maker' },
    { workflow: 'needs changes', by: 'maker' },
    { workflow: 'waiting', by: 'next' },
  ),
  asset('boat', { id: 'canceled', category: 'canceled' }, { workflow: 'in progress', by: 'idle' }),
];

test('a step counts for whoever works on it, an asset once, and nothing that is over', () => {
  const rows = new Map([...ASSETS, ...PEOPLE.map((id): Row => ({ id, type: 'user' }))].map((row) => [row.id, row]));
  const under = new Map([
    ['lantern', { assignee: ['maker', 'next', 'before'] }],
    ['boat', { assignee: ['idle'] }],
  ]);
  const all = calculate(rows, under, PEOPLE);
  expect(PEOPLE.map((id) => [id, all.get(id)?.['user-status'], all.get(id)?.['open-work']])).toEqual([
    ['maker', 'working', 1],
    ['next', 'free', 1],
    ['before', 'free', 0],
    ['idle', 'free', 0],
  ]);
  expect(openWork(rows, under)).toEqual(
    new Map([
      ['maker', ['lantern']],
      ['next', ['lantern']],
      ['before', []],
      ['idle', []],
    ]),
  );
});
