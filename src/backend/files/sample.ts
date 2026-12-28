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
import { readAsset, readTask, type SavedAsset, type SavedTask } from './read.ts';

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
const assetNamed = (name: string): formats.Asset => ({
  type: 'cakes/cake',
  name,
  about: 'A cake that glows.',
  tags: ['small'],
  project_tags: [],
  properties: { epic: null },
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
    deleted: false,
  });
};
export const addTags = (all: Change, id: string): void => {
  all.add(formats.tagGroup, places.tagGroupAt(id), {
    name: id,
    about: 'Choose one.',
    icon: null,
    several: false,
    tags: [{ id: `${id}-warm`, name: 'Warm', about: 'Like a fire.' }],
    deleted: false,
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
  /** What is handed in for the first part. */
  readonly handIn: string;
  /** What was found about it. */
  readonly taste: string;
}

/** Two tasks, a tag group, and an asset with two parts whose files are in art/NAME. */
export function addSample(root: string, all: Change, name: string): Sample {
  for (const file of ['base', 'top', 'idea']) put(root, `art/${name}/${file}.txt`, `${file} of ${name}\n`.repeat(9));
  addTags(all, name);
  const to = { what: 'created', to: 'to-do' } as const;
  const eggs = all.record('tasks', taskNamed(`Buy eggs ${name}`), to);
  const milk = all.record('tasks', taskNamed(`Buy milk ${name}`), to);
  const said = all.happened('tasks', milk.place, { what: 'commented', who: { user: ANN }, text: 'Fresh?' });
  const lantern = all.record('assets', assetNamed(`Lantern ${name}`), { what: 'created' });
  all.own(`art/${name}`, lantern.id);
  for (const part of ['base', 'top']) addPart(all, lantern.place, part);
  const handIn = all.happened('assets', lantern.place, {
    what: 'handed in',
    who: { user: ANN },
    step: 'base.bake',
    files: [{ path: 'base.txt', sha256: HASH }],
  });
  const taste = all.happened('assets', lantern.place, {
    what: 'validated',
    step: 'base.bake',
    hand_in: handIn,
    validation: 'taste',
    outcome: 'pass',
    finding: 'Tastes right.',
  });
  return { root, name, eggs, milk, said, lantern, handIn, taste };
}

export interface Project {
  readonly files: Files;
  readonly found: Outline;
}
export function lookAt(root: string): Project {
  const files = onDisk(root);
  return { files, found: outline(files) };
}

/** What the files of a sample say. */
export function read(
  { root, lantern, eggs }: Sample,
  { files, found }: Project = lookAt(root),
): { asset: SavedAsset | undefined; task: SavedTask | undefined } {
  const { tasks, assets } = found;
  const [asset, task] = [assets.get(lantern.id), tasks.get(eggs.id)];
  return { asset: asset && readAsset(files, asset).value, task: task && readTask(files, task).value };
}
