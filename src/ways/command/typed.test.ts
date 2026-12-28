import { expect, test } from 'vitest';
import { calls } from '#calls/list.ts';
import { optionsOf } from './options.ts';
import { takesFrom } from './typed.ts';

const typed = (name: keyof typeof calls, ...argv: string[]) =>
  takesFrom(optionsOf(calls[name]), argv, {
    input: () => 'What came in',
    file: (file) => `{"note": "${file}"}`,
  });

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
    typed('set', 'eggs', '--branch', 'none', '--mentions', 'none', '--size', 'none'),
    { name: 'eggs', mentions: [], properties: { branch: null, size: null } },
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
  [
    'what is said about a file is JSON, or the file that has it, also when an address or that file has such a sign of its own',
    typed(
      'handIn',
      'cake',
      'a.png',
      '--file-info',
      'a.png={"note": "a=b"}',
      '--file-info',
      'https://a.example/?b=c=d.json',
      '--file-info',
      'b.png=e=f.json',
    ),
    {
      name: 'cake',
      files: ['a.png'],
      fileInfo: {
        'a.png': { note: 'a=b' },
        'https://a.example/?b=c': { note: 'd.json' },
        'b.png': { note: 'e=f.json' },
      },
    },
  ],
  [
    'files can come after an option that takes one too',
    typed('handIn', 'cake', '--attachments', 'a.png', 'cake.glb', 'cream.glb'),
    { name: 'cake', attachments: ['a.png'], files: ['cake.glb', 'cream.glb'] },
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
  [() => typed('show', 'old', 'eggs'), 'Expected NAME; put quotes around values with spaces'],
  [
    () => typed('review', 'cake', 'approved', 'Good', '--evidence', 'a.png', 'b.png'),
    'Expected NAME VERDICT FINDING; put quotes around values with spaces. To pass multiple files, repeat --evidence for each',
  ],
  [
    () => typed('handIn', 'cake', 'cake.glb', '--attachments', 'a.png', 'b.png'),
    'List all main files together, not before and after --attachments. Repeat --attachments for each attachment',
  ],
  [
    () => typed('handIn', 'cake', 'a.png', '--file-info', 'a.png={note: Good}'), // what Windows PowerShell leaves of it
    'save the JSON to a file and pass --file-info a.png=info.json',
  ],
  [() => typed('show', 'eggs', '--all'), 'Unknown option: --all'],
  [() => typed('set', 'eggs', '--branch', '--size'), '--branch requires a value'],
  [() => typed('set', 'eggs', '--rename', 'a', '--rename', 'b'), '--rename accepts only one value'],
])('a mistake says what to do', (type, why) => {
  expect(type).toThrow(why);
});
