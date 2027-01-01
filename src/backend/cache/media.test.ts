import { symlinkSync } from 'node:fs';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { newId } from '#backend/files/ids.ts';
import { eventAt } from '#backend/files/places.ts';
import { fill, fingerprint, HASH, newProject, put, remove, taskNamed } from '#backend/files/sample.ts';
import type { Now } from './now.ts';
import type { Project } from './project.ts';
import { look, opened } from './sample-open.ts';
import { RandomProject } from './sample.ts';
import { fileAt, listing } from './stored.ts';

let root: string;
let open: Project;
beforeEach(async () => {
  ({ root } = new RandomProject(1));
  open = opened(root);
  await look(open);
});
afterEach(() => {
  open.close();
  remove(root);
});

const assets = ({ db }: Now) => db.all<[string]>("select row from items where type = 'assets/asset'").join();
const folders = ({ db }: Now) => db.all<[string]>("select row->>'place' from items where type = 'assets/asset'").flat();

test('a comment names no file outside the project', async () => {
  const [place = ''] = open.ask(folders);
  const file = { step: 'pack', path: '../secret/a.txt', sha256: HASH };
  put(root, eventAt(place, new Date(), newId()), JSON.stringify({ format: 5, what: 'commented', text: 'Look', file }));
  await look(open);
  expect(open.ask(assets)).toContain('file.path');
});

test('a large text is read in pieces, and what Git would make of its lines is known too', async () => {
  const lines = `${'a'.repeat((1 << 20) - 1)}\r\n`.repeat(17); // the first piece ends between both letters
  const text = { ...taskNamed('Whisk'), files: [{ path: 'files/a.txt' }] };
  const { place } = fill(root, (all) => all.record(text, { what: 'created', to: 'to-do' }));
  put(root, `${place}/files/a.txt`, lines);
  put(root, 'other.txt', lines.replaceAll('\r', ''));
  const [now, other] = [`${place}/files/a.txt`, 'other.txt'].map((one) => fingerprint(`${root}/${one}`));
  await look(open);
  const found = open.ask(({ db }) => fileAt(db, `${place}/files/a.txt`)?.found);
  expect(found).toEqual({ sha256: now, lineEndings: [other, now] });
});

test('a link that leads out of the project shows nothing of what is there', async () => {
  const outside = newProject();
  put(outside, 'a.txt', 'secret');
  const text = { ...taskNamed('Whisk'), files: [{ path: 'files/a.txt' }] };
  const { place } = fill(root, (all) => all.record(text, { what: 'created', to: 'to-do' }));
  symlinkSync(outside, `${root}/${place}/files`, 'junction');
  await look(open);
  const path = `${place}/files/a.txt`;
  expect(open.ask(({ db }) => [listing(db, path).length, fileAt(db, path)])).toEqual([1, undefined]);
  remove(outside);
});
