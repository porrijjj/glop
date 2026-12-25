/** What the conversion writes, and when it writes nothing. */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ATTRIBUTES } from '#backend/files/attributes.ts';
import { look } from '#backend/files/look.ts';
import { remove } from '#backend/files/sample.ts';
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
  convertProject(root, AREAS);
  expect(look(root)).toEqual(places);
});

/** What the converter says while a file has this text. */
const converting = (place: string, text: string) => {
  const file = join(root, place);
  const old = existsSync(file) ? readFileSync(file) : undefined;
  writeFileSync(file, text);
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
  expect(converting('tasks/activity.jsonl', '{}\n{\n')).toContain('Line 2 of');
  expect(converting('tasks/launch.json', '{ "version": 1 }')).toContain('is not a file of glop');
  expect(converting('tasks/half.json', '{ "format": 5 }')).toContain('half.json: it does not have the form');
  expect(converting('tasks/big.json', TOO_BIG)).toContain('big.json: properties.size');
  const twice = withResults('art/a3/asset.json', (results) => [...results, ...results]);
  expect(converting('art/a3/asset.json', twice)).toMatch(/a3\/asset.json: .* so keep only the one that counts/u);
  const none = withResults('art/a2/asset.json', () => []);
  expect(converting('art/a2/asset.json', none)).toMatch(/a2\/asset.json: .* says nothing, so remove/u);
  const said = readFileSync(join(root, 'art/a3/asset.json'), 'utf8');
  const number = said.replace(/("sha256": "[0-9a-f]+")/u, '$1, "properties": { "size": 1.0 }');
  expect(converting('art/a3/asset.json', number)).toMatch(/a3\/asset.json: its files have 1.0 .* is written 1 /u);
  const team = readFileSync(join(root, 'team.json'), 'utf8').replaceAll('"bo"', '"a-nn"');
  expect(converting('team.json', team)).toContain('asset.json: Ann could be ann or a-nn, so use one of these IDs');
  expect(look(root).size).toBe(0);
  const somebody = () => {
    rmSync(join(root, 'art/a3/asset.json'));
  };
  expect(() => convertProject(root, AREAS, somebody)).toThrow('at the same time');
  expect(look(root).size).toBe(0);
});
