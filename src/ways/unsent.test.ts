import fs, { existsSync, readFileSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, onTestFinished, test, vi } from 'vitest';
import { doing } from '#backend/calls/list.ts';
import { bakery } from '#backend/calls/sample.ts';
import { keepDraft } from '#calls/comments.ts';
import { askAt, cookieFrom } from './sample.ts';
import { serve } from './server.ts';

const EGGS = 'Buy eggs lantern-0';
const { root, here, asking, end } = bakery();
const glopper = await serve(here, { page: { send: (_, response) => response.end('The page') } });
afterAll(() => {
  glopper.end();
  end();
});
const own = { cookie: '', origin: `http://127.0.0.1:${glopper.port}` };
beforeAll(async () => {
  own.cookie = await cookieFrom(glopper.open());
});

let made = 0;
/** An ID that nothing has yet. */
const newId = () => {
  made += 1;
  return String(made + 2222222222).replaceAll(/[01]/gu, 'b');
};
const at = (id: string, name: string) => `/unsent/bakery/${id}/${encodeURIComponent(name)}`;
const bring = (id: string, name: string, says = name, headers: Partial<typeof own> = own) =>
  askAt(glopper.port, at(id, name), { method: 'PUT', headers, content: Buffer.from(says) });

test('files that somebody adds on the page go into their comment once, and none can be anything else there', async () => {
  const names = ['Cake.txt', 'Cake.txt', 'glopper.json', '../.gitattributes', 'con.txt', 'a:b?. '];
  const added = names.map(() => newId());
  for (const [i, id] of added.entries()) expect((await bring(id, String(names[i]), String(i))).code).toBe(200);
  const sent = { name: EGGS, draft: newId(), added, by: 'Ann' };
  const { comment } = await asking.comment(sent);
  expect((await asking.comment(sent)).comment.id).toBe(comment.id);
  expect(comment.files?.map(({ path }) => path.split(`/files/${comment.id}/`)[1])).toEqual([
    'Cake.txt',
    'Cake-2.txt',
    'file-glopper.json',
    '-.gitattributes',
    'file-con.txt',
    'a-b-',
  ]);
  expect(readFileSync(join(root, String(comment.files?.[1]?.path)), 'utf8')).toBe('1');
  // Another window can still write in the same draft, with the same files
  expect((await asking.comment({ ...sent, text: 'Two' })).comment.files).toHaveLength(names.length);
  await expect(asking.comment({ ...sent, added: [newId()] })).rejects.toThrow('no longer available');
});

test('only a page of Glopper brings one, never over another, and it comes back as nothing that can act', async () => {
  const id = newId();
  expect((await bring(id, 'a.html', '<script>', { cookie: own.cookie })).code).toBe(405);
  expect((await bring(id, 'a.html', '<script>', { ...own, origin: 'http://a.example' })).code).toBe(403);
  expect((await bring('..', 'a.html')).code).not.toBe(200);
  expect((await bring(id, 'a.html', '<script>')).code).toBe(200);
  expect((await bring(id, 'b.html')).code).toBe(400);
  const { code, headers } = await askAt(glopper.port, at(id, 'a.html'), { method: 'GET', headers: own });
  expect([code, headers['content-security-policy'], headers['x-content-type-options']]).toEqual([
    200,
    'sandbox',
    'nosniff',
  ]);
});

/** Refuses to delete this, as Windows does while another program has it open. */
function keepThere(place: string): void {
  const { rm } = fs.promises;
  const deletes = vi.spyOn(fs.promises, 'rm').mockImplementation(async (path, how) => {
    if (path === place) throw Object.assign(new Error('busy'), { code: 'EBUSY' });
    await rm(path, how);
  });
  onTestFinished(() => {
    deletes.mockRestore();
  });
}

test('one goes a day after it left its last draft, and one that nobody can delete stops nothing', async () => {
  const { you } = await doing('you')(here, { name: 'Ann' });
  const [kept, left, stuck] = [newId(), newId(), newId()];
  const folder = (id: string) => join(here.home, '.glopper/unsent', id);
  const longAgo = () => {
    for (const id of [kept, left, stuck].filter((one) => existsSync(folder(one)))) utimesSync(folder(id), 0, 0);
  };
  for (const id of [kept, left, stuck]) await bring(id, 'Cake.txt');
  longAgo();
  keepThere(folder(stuck));
  const files = [{ id: kept, name: 'Cake.txt', bytes: 8, type: null }];
  const draft = { id: newId(), text: '', files };
  const written = { project: 'bakery', by: you.id, place: 'say/a', was: [] };
  /** How many drafts and which files are there once a window has written this for the `turn`th time. */
  const after = async (turn: number, says: object | null) => {
    const said = keepDraft.takes.parse({ ...written, draft: says, from: { window: 'a', turn } });
    const { now } = await doing('keepDraft')(here, said);
    return [now.length, ...[kept, left, stuck].map((id) => existsSync(folder(id)))];
  };
  expect(await after(1, draft)).toEqual([1, true, false, true]);
  longAgo();
  expect(await after(2, null)).toEqual([0, true, false, true]);
  expect(await after(3, null)).toEqual([0, true, false, true]);
  longAgo();
  expect(await after(4, null)).toEqual([0, false, false, true]);
});
