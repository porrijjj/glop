import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { bakery, INSTALLED, newProject, remove } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';
import { TERMINAL } from './sample.ts';

let made: ReturnType<typeof bakery>;
let home = '';
let closing = new AbortController();
beforeEach(() => {
  [made, home, closing] = [bakery(), newProject(), new AbortController()];
});
afterEach(() => {
  made.end();
  remove(home);
});

const runAs =
  (name: string) =>
  async (...argv: string[]) => {
    const env = { GLOPPER_BY: name };
    const terminal = { ...TERMINAL, folder: made.root, home, env, untilClosing: () => closing.signal };
    return (await command(argv, terminal, INSTALLED)).text;
  };
const [ann, baker] = [runAs('Ann'), runAs('Baker')];
const idIn = (text: string) => String(text.split(' ')[0]);

/** Gives the ID of a task of the baker, and how somebody writes there and gets the ID of that. */
async function begin() {
  await runAs('Ann')('you', 'Ann');
  await ann('add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'Bake cakes');
  const task = idIn(await ann('add', 'task', 'Slice loaf', '--requested-by', 'Ann', '--assignee', 'Baker'));
  const ask = async (text: string) =>
    idIn(await baker('comment', task, text, '--options', 'Thick', '--options', 'Thin', '--for', 'Ann'));
  return { task, ask };
}

/** The command to go on with, without its first word. */
const next = (text: string) => String(/glopper (wait --after \S+)$/u.exec(text)?.[1]).split(' ');

test('it ends with the first answer, and again at once until the question is closed', async () => {
  const { task, ask } = await begin();
  const [first, second] = [await ask('How thick?'), await ask('With crust?')];
  const waiting = baker('wait');
  await baker('comment', task, 'Heating the oven.');
  await ann('react', task, first, '👀');
  await ann('comment', idIn(await ann('add', 'task', 'Sweep', '--requested-by', 'Ann')), 'Not for the baker.');
  await ann('answer', task, second, 'Thin');
  const said = await waiting;
  expect(said).toMatch(
    new RegExp(
      `answered: With crust\\?[^]*close-question ${task} ${second}\n\nKeep waiting with glopper wait --after `,
      'u',
    ),
  );
  for (const other of ['How thick?', 'oven', 'Not for']) expect(said).not.toContain(other);
  expect(await baker('wait')).toContain('With crust?');
});

test('nothing that others write between two waits is lost, and nothing comes twice', async () => {
  const { task, ask } = await begin();
  const question = await ask('How thick?');
  const waiting = baker('wait');
  await ann('comment', task, 'Use the rye.');
  const first = await waiting;
  expect(first).toContain('Use the rye.');
  await ann('reply', task, question, 'Which loaf?');
  await ann('comment', task, 'The knife is new.');
  const second = await baker(...next(first));
  expect(second).toMatch(/Which loaf\?[^]*or reply with glopper reply\.[^]*The knife is new\./u);
  expect(second).not.toContain('Use the rye.');
  closing.abort();
  expect(await baker(...next(second))).toMatch(
    /^Glopper is closing, so waiting stopped\. Resume with glopper wait --after /u,
  );
});

test('in a project where nothing has happened yet, nothing is lost between two waits either', async () => {
  remove(join(made.root, 'glopper/work'));
  await ann('you', 'Ann');
  await ann('add', 'user', 'Baker', '--user-type', 'agent', '--guides', 'Bake cakes');
  const waiting = baker('wait');
  await baker('find', 'loaf'); // by now it waits
  closing.abort();
  const said = await waiting;
  closing = new AbortController();
  const task = idIn(await ann('add', 'task', 'Slice loaf', '--requested-by', 'Ann', '--assignee', 'Baker'));
  await ann('comment', task, 'Use the rye.');
  expect(await baker(...next(said))).toContain('Use the rye.');
});

test('it also ends with a question for them anywhere, and with each note of somebody else about their work', async () => {
  const { task } = await begin();
  const other = idIn(await ann('add', 'task', 'Sweep', '--requested-by', 'Ann'));
  /** What the baker hears once somebody did these. Each time only the last one is for them. */
  const hears = async (...did: string[][]) => {
    const waiting = baker('wait', '--after', new Date().toISOString());
    for (const argv of did) await ann(...argv);
    return waiting;
  };
  const asks = ['comment', other, 'Is it clean?', '--options', 'Yes', '--options', 'No', '--for', 'Baker'];
  expect(await hears(['comment', other, 'Dusty.'], asks)).toMatch(/^(?![^]*Dusty)[^]*Sweep[^]*Is it clean\?/u);
  const done = ['move', task, 'Done', 'The loaf is sliced.'];
  expect(await hears(['move', task, 'Doing'], done)).toMatch(
    /Slice loaf \(.*\)\n\n.+\n {2}\d\d:\d\d Moved to Done \(Ann\)\n {4}The loaf is sliced\.\n\nKeep waiting/u,
  );
  const given = ['move', other, 'Doing', 'Use the big broom.', '--assignee', 'Baker'];
  expect(await hears(['move', other, 'Done'], given)).toMatch(/^(?![^]*Done)[^]*Use the big broom\./u);
});

test('it needs a user, and says so when the project is gone', async () => {
  await begin();
  expect(await runAs('')('wait')).toBe(await runAs('')('add', 'task', 'Sweep', '--requested-by', 'Ann'));
  const waiting = baker('wait');
  await baker('find', 'loaf'); // by now it waits
  await rm(made.root, { recursive: true, maxRetries: 10 }); // while this program goes on, or it couldn't let go of it
  expect(await waiting).toBe(`${made.root} no longer contains a Glopper project`);
});
