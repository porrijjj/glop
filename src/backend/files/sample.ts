/** Small records for tests. Everything of one sample has its name in its place, so many can be in one project. */
import {
  closeSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Change } from './change.ts';
import * as formats from './formats.ts';
import { EDITION } from './edition.ts';
import { fingerprint, newId } from './ids.ts';
import { type Files, onDisk, type Outline, outline } from './look.ts';
import * as places from './places.ts';
import { goesThroughStages, readRecord, type SavedStaged, type SavedRecord, type SavedTask } from './read.ts';

export const ANN = newId();
export const HASH = '1'.repeat(64);

export const taskNamed = (name: string): formats.Task => ({
  type: 'task',
  name,
  about: 'Six of them.',
  mentions: [],
  files: [],
  properties: { cost: null, due: null, epic: null, 'requested-by': ANN, branch: null, 'pull-request': null },
});
const assetNamed = (name: string): formats.StagedWork => ({
  type: 'asset',
  subtype: 'cakes/cake',
  name,
  about: 'A cake that glows.',
  mentions: [],
  files: [],
  properties: { epic: null, tags: ['cakes/small'] },
  steps: [{ stage: 'pack' }],
  data: null,
  fork: null,
});

export const newProject = (): string => mkdtempSync(join(tmpdir(), 'glopper-'));
export const remove = (root: string): void => {
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
};
/** Makes many files at once. Nobody else knows the project yet, so nothing has to be safe. */
export function fill<Of>(root: string, work: (all: Change) => Of): Of {
  const all = new Change(root);
  const result = work(all);
  for (const { place, content } of all.writes) put(root, place, content);
  return result;
}

/** Nobody needs a right for one of these on Windows. */
export const linkTo = (folder: string, place: string): void => {
  symlinkSync(folder, place, 'junction');
};

export const put = (root: string, place: string, text: string | Buffer): void => {
  mkdirSync(dirname(join(root, place)), { recursive: true });
  writeFileSync(join(root, place), text);
};
/** Writes into a file like a program that isn't done with it yet. Gives what closes it. */
export function holdOpen(root: string, place: string, text: string): () => void {
  const file = openSync(join(root, place), 'r+');
  writeSync(file, text);
  return () => {
    closeSync(file);
  };
}
/** Leaves a change as a program does that is stopped after the first of its two files. */
export const putHalf = (root: string, place: string, text: string): void => {
  put(root, place, text);
  const sha256 = fingerprint(join(root, place));
  const rows = [place, `${place}.other`].map((one, n) => ({ place: one, draft: `${n}.new`, sha256 }));
  put(root, `${places.MADE}/saving/note.json`, JSON.stringify(rows));
};
export const copyFolder = (root: string, from: string, to: string): void => {
  cpSync(join(root, from), join(root, to), { recursive: true });
};
/** A new folder with a secret in it, somewhere else, and a link that leads there. */
export const linkOut = (root: string, from: string): string => {
  const outside = newProject();
  put(outside, 'secret.txt', 'Hidden');
  linkTo(outside, join(root, from));
  return outside;
};
export const rename = (root: string, from: string, to: string): void => {
  renameSync(join(root, from), join(root, to));
};
/** Says what the project is, without which nothing can be saved. */
export const putProject = (root: string, { name = 'Bakery', extensions = [] }: Partial<formats.Project>): void => {
  const says = { format: formats.project.number, edition: EDITION, name, extensions };
  put(root, places.PROJECT, JSON.stringify(says, undefined, 2));
};
/** `ids` are those of its extensions. */
export const addProject = (root: string, ...ids: readonly string[]): void => {
  putProject(root, { extensions: ids.map((id) => ({ id, version: '0.0.0' })) });
};

export const addUser = (all: Change, name: string, id = newId()): void => {
  all.add(formats.user, places.newUser(name, id), {
    name,
    type: 'person',
    about: 'Bakes.',
    properties: { manager: null },
    color: null,
    archived: false,
  });
};
export const addPart = (all: Change, record: string, id: string): void => {
  all.add(formats.part, places.partAt(record, id), {
    name: id,
    parent: null,
    steps: [{ stage: 'bake' }],
    deleted: false,
  });
};

interface Place {
  readonly id: string;
  readonly place: string;
}
export interface Sample {
  readonly root: string;
  readonly name: string;
  readonly eggs: Place;
  readonly milk: Place;
  /** What Ann said about the milk. */
  readonly said: string;
  readonly lantern: Place;
  /** When somebody set its first part to In review. */
  readonly asked: string;
  /** What was found about it. */
  readonly taste: string;
}

/** Two tasks and an asset with two parts whose files are in art/NAME. */
export function addSample(root: string, all: Change, name: string): Sample {
  for (const file of ['base', 'top', 'idea']) put(root, `art/${name}/${file}.txt`, `${file} of ${name}\n`.repeat(9));
  const to = { what: 'created', to: 'to-do' } as const;
  const eggs = all.record(taskNamed(`Buy eggs ${name}`), to);
  const milk = all.record(taskNamed(`Buy milk ${name}`), to);
  const said = all.happened(milk.place, { what: 'commented', who: { user: ANN }, text: 'Fresh?' });
  const lantern = all.record(assetNamed(`Lantern ${name}`), { what: 'created' });
  all.own(`art/${name}`, lantern.id);
  for (const part of ['base', 'top']) addPart(all, lantern.place, part);
  const who = { user: ANN };
  const files = [{ path: 'base.txt' }];
  const step = 'base.bake';
  all.happened(lantern.place, { what: 'attached', who, step, files });
  const kept = [{ path: 'base.txt', sha256: HASH }];
  const about = { files: HASH };
  const asked = all.happened(lantern.place, { what: 'moved', who, step, to: 'in review', given: about, files: kept });
  const found = { validation: 'taste', outcome: 'pass', finding: 'Tastes right.' } as const;
  const taste = all.happened(lantern.place, { what: 'validated', step, about, ...found });
  return { root, name, eggs, milk, said, lantern, asked, taste };
}

export interface Project {
  readonly files: Files;
  readonly found: Outline;
}
export function lookAt(root: string): Project {
  const files = onDisk(root);
  return { files, found: outline(files) };
}

/** What the files of a record say. */
export function savedAt(files: Files, { records }: Outline, id: string): SavedRecord | undefined {
  const found = records.get(id);
  return found && readRecord(files, found).value;
}

/** What the files of a sample say. */
export function read(
  { root, lantern, eggs }: Sample,
  { files, found }: Project = lookAt(root),
): { asset: SavedStaged | undefined; task: SavedTask | undefined } {
  const [asset, task] = [lantern, eggs].map(({ id }) => savedAt(files, found, id));
  return {
    asset: asset && goesThroughStages(asset) ? asset : undefined,
    task: task && !goesThroughStages(task) ? task : undefined,
  };
}
