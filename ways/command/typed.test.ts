import { expect, test } from 'vitest';
import { calls } from '#calls/list.ts';
import { optionsOf } from './options.ts';
import { takesFrom } from './typed.ts';

const typed = (name: keyof typeof calls, ...argv: string[]) =>
  takesFrom(optionsOf(calls[name]), argv, () => 'What came in');

test.each([
  ['words to search for need no quotes', typed('find', 'old', 'lantern'), { words: 'old lantern' }],
  [
    'any other option is a property',
    typed('find', '--status', 'To do', '--status=Done', '--epic', 'none'),
    { filters: { status: ['To do', 'Done'], epic: ['none'] } },
  ],
  ['a number is one, and a flag needs no value', typed('find', '--take', '5', '--down'), { take: 5, down: true }],
  [
    'none takes away what there is',
    typed('set', 'eggs', '--branch', 'none', '--epics', 'none', '--size', 'none'),
    { name: 'eggs', branch: null, epics: [], properties: { size: null } },
  ],
  ['a text can come in', typed('comment', 'eggs', '-'), { name: 'eggs', text: 'What came in' }],
  [
    'a file with a place in it is JSON, and any other only its path',
    [typed('comment', 'eggs', 'Hm', '--on', 'a.png'), typed('comment', 'eggs', 'Hm', '--on', '{"path": "a.png"}')],
    [
      { name: 'eggs', text: 'Hm', on: 'a.png' },
      { name: 'eggs', text: 'Hm', on: { path: 'a.png' } },
    ],
  ],
  ['after two hyphens everything is a word', typed('comment', 'eggs', '--', '--no'), { name: 'eggs', text: '--no' }],
  [
    'one of several goes by its name alone',
    typed('add', 'Epic', 'Party', '--asset', 'Cake', '--asset', 'Pie'),
    { type: 'epic', name: 'Party', assets: ['Cake', 'Pie'] },
  ],
  [
    'what else is known has names',
    typed('move', 'eggs', 'done', '--info', 'agent-model=A=B'),
    { name: 'eggs', status: 'done', info: { 'agent-model': 'A=B' } },
  ],
])('%s', (_, takes, wanted) => {
  expect(takes).toEqual(wanted);
});

test.each([
  [() => typed('move', 'eggs'), 'Missing STATUS'],
  [() => typed('show', 'old', 'eggs'), 'This command takes NAME; put quotes around spaces'],
  [() => typed('show', 'eggs', '--all'), 'Unknown option: --all'],
  [() => typed('set', 'eggs', '--branch', '--size'), '--branch needs a value'],
  [() => typed('set', 'eggs', '--branch', 'a', '--branch', 'b'), '--branch takes one value'],
])('a mistake says what to do', (type, why) => {
  expect(type).toThrow(why);
});
