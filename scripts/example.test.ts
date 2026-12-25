/** The made-up project has to stay whole, since tests, pictures and Look dev take what they show from it. */
import { cpSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { finding } from '#backend/extensions/file-types.ts';
import { EXTENSION, extensionIn } from '#backend/files/extension.ts';
import { newProject, remove } from '#backend/files/sample.ts';
import { own } from './own.ts';

const folder = join(import.meta.dirname, '../example');
const extensions = ['props', 'noises'].map((id) => {
  const place = join(folder, 'extensions', id);
  return extensionIn(id, place, readFileSync(join(place, EXTENSION), 'utf8'));
});
const root = newProject(); // a copy, since glop writes into a project it opens
const { types } = finding(root, own)();
const here = new Here([{ id: 'game', folder: root }], () => ({ extensions, types }), root);
const asking = new Asking(here, 'game');
beforeAll(async () => {
  cpSync(join(folder, 'game'), root, { recursive: true });
  await here.look('game');
});
afterAll(() => {
  here.close();
  remove(root);
});

/** The names of its assets with a problem, its statuses, how many forks it has and the types of its files. */
async function shownIn() {
  const { lines } = await asking.find({ tab: 'overview/assets', take: 200 });
  const rows = lines.flatMap((line) => ('row' in line ? [line.row] : []));
  const files: { readonly type: string | null }[] = [];
  for (const { id } of rows) {
    const { asset } = await asking.show({ name: id });
    for (const step of asset?.steps ?? []) files.push(...step.files, ...step.attachments);
  }
  return {
    wrong: rows.filter(({ problems }) => problems !== undefined).map(({ name }) => name),
    statuses: new Set(rows.map(({ status }) => status)),
    forks: rows.filter(({ fork }) => fork !== undefined).length,
    types: new Set(files.map(({ type }) => type)),
  };
}

test('only one asset in the example is wrong, and it has every status and type of file', async () => {
  expect(extensions.map(({ why }) => why)).toEqual([undefined, undefined]);
  expect(extensions.flatMap(({ problems }) => problems)).toEqual([]);
  expect((await asking.everything()).wrong).toEqual([]);
  expect(await shownIn()).toEqual({
    wrong: ['Old barrel'],
    statuses: new Set(['to-do', 'in-progress', 'in-review', 'needs changes', 'done', 'canceled', 'invalid']),
    forks: 2,
    types: new Set(types.map(({ id }) => id)),
  });
});

const TEXTS = new Set(['', '.css', '.html', '.json', '.md', '.py', '.ts', '.tsx', '.txt']);
/** The path of a file, and what it says when it is a text. */
function said(place: string): string {
  const path = relative(folder, place);
  return TEXTS.has(extname(place)) ? `${path}: ${readFileSync(place, 'utf8')}` : path;
}

test('no word in it belongs to an area', () => {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((one) => one.isFile());
  const all = files.map(({ parentPath, name }) => said(join(parentPath, name)));
  const wrong = all.filter((text) => /mesh|model|music|audio|vfx|texture|rigging/iu.test(text));
  expect(wrong.map((text) => text.slice(0, 200))).toEqual([]);
});
