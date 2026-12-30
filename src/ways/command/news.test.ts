import { afterAll, expect, test } from 'vitest';
import { bakery, INSTALLED } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';

const { root, end } = bakery();
afterAll(end);

const runAs =
  (env: Record<string, string>) =>
  async (...argv: string[]) => {
    const terminal = {
      folder: root,
      home: root,
      env,
      input: () => '',
      tell: () => {},
      get: () => Promise.reject(new Error('Nothing here needs the internet')),
      run: () => Promise.reject(new Error('Nothing here starts a program')),
      watch: () => Promise.reject(new Error('Nothing here starts a program')),
      programs: { page: '', start: () => Promise.resolve(), browse: () => Promise.resolve(false) },
      guides: '',
      own: [],
    };
    return (await command(argv, terminal, INSTALLED)).text;
  };
const [ann, baker] = [runAs({ GLOPPER_BY: 'Ann' }), runAs({ GLOPPER_BY: 'Baker' })];
const lastLine = (text: string) => text.split('\n').at(-1);
const idIn = (text: string) => String(text.split(' ')[0]);

test('any command tells whoever asked a question of its answer until they close it, and of a reply until they reply', async () => {
  await ann('add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'Bake cakes');
  const task = idIn(await ann('add', 'task', 'Slice loaf', '--requested-by', 'Ann'));
  const ask = async (text: string) =>
    idIn(await baker('comment', task, text, '--options', 'Thick', '--options', 'Thin', '--for', 'Ann'));
  const [first, second] = [await ask('How thick?'), await ask('With crust?')];
  const elsewhere = () => baker('find', 'eggs');
  const quiet = await elsewhere();
  const view = (id: string) => `View it: glopper show ${task} --comment ${id}`;

  await ann('reply', task, second, 'Which loaf?');
  expect(lastLine(await elsewhere())).toBe(`Ann replied to your question on Slice loaf. ${view(second)}`);
  await baker('reply', task, second, 'The rye.');
  expect(await elsewhere()).toBe(quiet);

  await ann('answer', task, first, 'Thick');
  await ann('answer', task, second, 'Thin');
  await baker('reply', task, first, 'Slicing now.');
  const told = `Your question on Slice loaf was answered (1 more question). ${view(first)}`;
  expect(lastLine(await elsewhere())).toBe(told);
  expect(lastLine(await baker('move', task, 'doing'))).toBe(told);
  expect(await baker('show', task)).not.toContain(view(first)); // it says the answer itself
  expect(await ann('find', 'eggs')).toBe(quiet);
  expect(await runAs({ CLAUDECODE: '1' })('find', 'eggs')).not.toContain('question');
  expect(await baker('find', 'eggs', '--json')).not.toContain('question on');

  const close = `glopper close-question ${task} ${first}`;
  expect(lastLine(await baker('show', task, '--comment', first))).toContain(close);
  await baker('close-question', task, first);
  expect(lastLine(await elsewhere())).toBe(`Your question on Slice loaf was answered. ${view(second)}`);
  await baker('resolve', task, second);
  expect(await elsewhere()).toBe(quiet);
});

test('somebody who is not on the team hears of answers by the name they gave', async () => {
  const zed = runAs({ GLOPPER_BY: 'Zed' });
  const task = idIn(await ann('add', 'task', 'Rye loaf', '--requested-by', 'Ann'));
  const quiet = await zed('find', 'eggs');
  const question = idIn(
    await zed('comment', task, 'How dark?', '--options', 'Light', '--options', 'Dark', '--for', 'Ann'),
  );
  await ann('answer', task, question, 'Dark');
  expect(lastLine(await zed('find', 'eggs'))).toContain('Your question on Rye loaf was answered.');
  expect(await runAs({ GLOPPER_BY: 'Theo' })('find', 'eggs')).toBe(quiet);
  await zed('close-question', task, question);
  expect(await zed('find', 'eggs')).toBe(quiet);
});
