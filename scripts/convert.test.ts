/** What the conversion writes, and when it writes nothing. */
import { existsSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ATTRIBUTES } from '#backend/files/attributes.ts';
import { look } from '#backend/files/look.ts';
import { put, remove } from '#backend/files/sample.ts';
import { convertProject } from './convert.ts';
import { readOld } from './convert/old.ts';
import { convert } from './convert/project.ts';
import { areasOf, open } from './convert/sample.ts';

const TOO_BIG =
  '{ "format": 5, "type": "task", "name": "Big", "status": "next", "requested_by": "ann", "properties": { "size": 1e999 } }';

/** Two assets without a task, which is enough to see what is written. */
const FEW = /\/(?:tasks|tasks\/activity|team|tags|art\/a[23]\/.*)\.jsonl?$/u;

const AREAS = areasOf('first');
let root = '';
beforeEach(() => {
  root = open('first', FEW);
});
afterEach(() => {
  remove(root);
});

test('a project is converted beside its old files, and again without a change', () => {
  convertProject(root, AREAS);
  const { files } = convert(readOld(root), AREAS);
  for (const [place, text] of files) expect(readFileSync(join(root, place), 'utf8')).toBe(text);
  expect(readFileSync(join(root, 'art/a2', ATTRIBUTES), 'utf8')).toContain('* -text');
  const places = look(root);
  for (const place of ['tasks/tasks.json', 'art/a2/asset.json']) utimesSync(join(root, place), 9, 9); // as in a new clone
  convertProject(root, AREAS);
  expect(look(root)).toEqual(places);
});

test('what an agent ran in and with has its new names', () => {
  const place = join(root, 'art/a2/asset.json');
  const info = '"who": {"info": {"app": "Oven 4", "ai": "Baker 2"}, ';
  writeFileSync(place, readFileSync(place, 'utf8').replaceAll('"who": {', info));
  convertProject(root, AREAS);
  const { files } = convert(readOld(root), AREAS);
  const said = Array.from(files.values()).join('');
  expect(said).toMatch(/"agent-harness": "Oven 4",\s+"agent-model": "Baker 2"/u);
});

test('a project keeps the pages that glopper and each area with assets in it brought', () => {
  convertProject(root, AREAS);
  const said = readFileSync(join(root, 'glopper/pages.json'), 'utf8');
  const { pages } = JSON.parse(said) as { readonly pages: readonly { readonly id: string }[] };
  const cakes = { id: 'cakes', icon: 'star', filter: { 'asset-type': ['cakes/cake', 'cakes/biscuit'] } };
  expect([pages[0]?.id, pages.at(-1)?.id]).toEqual(['overview', 'tasks']);
  expect(pages).toContainEqual(expect.objectContaining(cakes));
});

const LOST = '{"at":"2026-05-01T00:00:00Z","of":"lost","to":"done","who":{"by":"ann"}}';
const NOT_LOST = '{ "format": 2, "at": "2026-01-02T00:00:00Z", "text": "Nobody lost this" }';
const shown = (...files: string[]) =>
  JSON.stringify({ format: 5, type: 'task', name: 'New', status: 'next', requested_by: 'ann', files });

test('a task has any name but tasks.json, also that of a file of the project', () => {
  for (const id of ['dashboard', 'team', 'tags']) put(root, `tasks/${id}.json`, shown());
  put(root, 'tasks/comments/dashboard/one.json', NOT_LOST);
  const texts = [...convert(readOld(root), AREAS).files.values()];
  expect(texts.filter((text) => text.includes('"name": "New"'))).toHaveLength(3);
  expect(texts.filter((text) => text.includes('Nobody lost this'))).toHaveLength(1);
});

test('what the new files have no place for is named', () => {
  put(root, 'tasks/new.json', shown('gone.png'));
  put(root, 'tasks/comments/lost/one.json', NOT_LOST);
  put(root, 'tasks/comments/two.json', NOT_LOST);
  put(root, 'tasks/comments/new/old/three.json', NOT_LOST);
  put(root, 'tasks/activity.jsonl', `\n${LOST}\n{"at":"2026-05`); // half a line that a stopped program left
  put(root, 'dashboard.json', '{ "format": 1, "use": ["tools/own"] }');
  expect(convertProject(root, AREAS)).toEqual([
    expect.stringMatching(/^dashboard.json: left out .* tools\/own$/u),
    expect.stringMatching(/^tasks\/comments\/new\/old\/three.json: left out/u),
    expect.stringMatching(/^tasks\/comments\/two.json: left out/u),
    expect.stringMatching(/^tasks\/comments\/lost: left out/u),
    expect.stringMatching(/^tasks\/activity.jsonl: left out .* gone: lost$/u),
    'tasks/new.json: there is no file gone.png, so only its name stays',
  ]);
});

/** A comment without a word. */
const only = (path: string) => JSON.stringify({ format: 2, at: '2026-01-02T00:00:00Z', files: [path] });

test('a comment that says nothing without a file that is gone is left out, and one that names a folder is named', () => {
  put(root, 'art/a2/comments/shot.json', only('gone.png'));
  expect(convertProject(root, AREAS).filter((one) => one.includes('/comments/'))).toEqual([
    'art/a2/comments/shot.json: left out gone.png, because there is no such file any more',
    'art/a2/comments/shot.json: left out, because it says nothing without its files',
  ]);
  put(root, 'art/a2/pics/one.png', 'a picture');
  expect(converting('art/a2/comments/two.json', only('pics'))).toContain(
    'art/a2/comments/two.json: pics is a folder, so name the files in it',
  );
  expect(converting('art/a2/comments/two.json', only('pics/'))).toContain('art/a2/comments/two.json: pics/');
});

test('a document of a task still finds its pictures', () => {
  put(root, 'tasks/files/plan/plan.md', '![A shot](pics/shot.png)');
  put(root, 'tasks/files/plan/pics/shot.png', 'a picture');
  put(root, 'tasks/new.json', shown('files/plan/plan.md', 'files/plan/pics/shot.png'));
  convertProject(root, AREAS);
  const kept = [...look(root).files.keys()].filter((place) => place.includes('/files/'));
  expect(kept.map((place) => place.replace(/^.*\/files\/\w+\//u, ''))).toEqual(['pics/shot.png', 'plan.md']);
});

test('an earlier conversion that says something else is refused, down to a picture that was cut', () => {
  put(root, 'tasks/shot.png', 'a picture');
  put(root, 'tasks/new.json', shown('shot.png'));
  convertProject(root, AREAS);
  const picture = String([...look(root).files.keys()].find((place) => place.endsWith('shot.png')));
  put(root, picture, 'a pic');
  expect(() => convertProject(root, AREAS)).toThrow(`for example in ${picture}. Delete glopper/ if`);
  put(root, picture, 'a picture');
  put(root, 'tasks/new.json', shown());
  expect(() => convertProject(root, AREAS)).toThrow('Delete glopper/ if');
});

/** What the converter says while a file has this text. */
const converting = (place: string, text: string) => {
  const file = join(root, place);
  const old = existsSync(file) ? readFileSync(file) : undefined;
  put(root, place, text);
  let said = 'Converted';
  try {
    convertProject(root, AREAS);
  } catch (error) {
    said = String(error);
  }
  rmSync(file);
  if (old) writeFileSync(file, old);
  return said;
};

/** The text of an asset with other results in all its reports. */
function withResults(place: string, change: (results: readonly unknown[]) => readonly unknown[]): string {
  const said = JSON.parse(readFileSync(join(root, place), 'utf8')) as {
    readonly steps: readonly { readonly report?: { readonly results: readonly unknown[] } }[];
  };
  const steps = said.steps.map((step) =>
    step.report ? { ...step, report: { ...step.report, results: change(step.report.results) } } : step,
  );
  return JSON.stringify({ ...said, steps });
}

test('what is wrong keeps everything from being converted', () => {
  expect(converting('art/a2/asset.json', '{')).toContain("can't be read");
  expect(converting('tasks/activity.jsonl', '{}\n{\n')).toContain('activity.jsonl, line 2: it can');
  expect(converting('tasks/launch.json', '{ "version": 1 }')).toContain('is not a file of glopper');
  expect(converting('tasks/half.json', '{ "format": 5 }')).toContain(
    "half.json: it must have required property 'name'",
  );
  expect(converting('tasks/big.json', TOO_BIG)).toContain('big.json: properties.size');
  const twice = withResults('art/a3/asset.json', (results) => [...results, ...results]);
  expect(converting('art/a3/asset.json', twice)).toMatch(/a3\/asset.json: .* so keep only the one that counts/u);
  const none = withResults('art/a2/asset.json', () => []);
  expect(converting('art/a2/asset.json', none)).toMatch(/a2\/asset.json: .* says nothing, so remove/u);
  const said = readFileSync(join(root, 'art/a3/asset.json'), 'utf8');
  const number = said.replace(/("sha256": "[0-9a-f]+")/u, '$1, "properties": { "size": 1.0 }');
  expect(converting('art/a3/asset.json', number)).toMatch(/a3\/asset.json: its files have 1.0 .* is written 1 /u);
  const reserved = readFileSync(join(root, 'art/a2/asset.json'), 'utf8').replaceAll(/"p0(?=[".])/gu, '"aux');
  expect(converting('art/a2/asset.json', reserved)).toContain(
    'a2/asset.json: the ID aux: reserved file name on Windows',
  );
  expect(converting('dashboard.json', '{ "format": 1, "port": 3 }')).toContain('properties: port');
  const tag = '{ "format": 1, "tags": [{ "id": "red", "name": "Red", "about": "Warm", "group": "color" }] }';
  expect(converting('tags.json', tag)).toContain('tags.json: Tag red: unknown tag group color');
  expect(converting('glopper/notes.md', 'mine')).toContain('a folder glopper of its own, with glopper/notes.md in it');
  const team = readFileSync(join(root, 'team.json'), 'utf8').replaceAll('"bo"', '"a-nn"');
  expect(converting('team.json', team)).toContain('asset.json: Ann is ambiguous (ann or a-nn). Specify one by ID');
  expect(look(root).files.size).toBe(0);
  const somebody = () => {
    rmSync(join(root, 'art/a3/asset.json'));
  };
  expect(() => convertProject(root, AREAS, somebody)).toThrow('at the same time');
  expect(look(root).files.size).toBe(0);
});
