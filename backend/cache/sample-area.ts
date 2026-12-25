/** What a made-up project is about, for tests. */
import type { SavedArea } from '#backend/files/area.ts';
import { extensionIn, type InstalledExtension, type SavedExtension } from '#backend/files/extension.ts';
import type { Statuses } from '#backend/files/formats.ts';
import { OLDEST } from '#backend/files/version.ts';
import type { Installed } from './from.ts';
import { setupOf } from './setup.ts';

export const AREA: SavedArea = {
  id: 'cakes',
  name: 'Cakes',
  icon: 'star',
  approval: { by: ['person'], open_results: 'block' },
  stages: ['bake', 'pack'].map((id) => ({ id, name: id, goal: 'Do it.', done: 'It is done.', holds: 'several' })),
  types: [{ id: 'cake', name: 'Cake', about: 'Round.', stages: ['bake', 'pack'], optional: ['pack'] }],
  tags: [{ id: 'small', name: 'Small', about: 'For one.', types: ['cake'] }],
  tools: [
    {
      id: 'mixer',
      name: 'Mixer',
      use: 'Mix the dough.',
      run: ['./mixer.py'],
      args: 'IN OUT',
      types: ['cake'],
      stages: ['bake'],
    },
  ],
  validations: [
    {
      id: 'taste',
      name: 'Taste',
      proves: 'It tastes right.',
      types: ['cake'],
      stages: ['bake'],
      on: ['part'],
      required: true,
      evidence: false,
    },
  ],
};

const { id, name, ...area } = AREA;
/** What the extension that brings it says. */
export const EXTENSION: SavedExtension = {
  id,
  name,
  version: '1.2.0',
  about: 'Bake cakes.',
  needs: [{ id: 'glop', version: OLDEST }],
  area,
};
/** That extension on somebody's computer. `other` is what it says besides or instead. */
export const installed = (other: object = {}): InstalledExtension =>
  extensionIn(id, '/made-up/cakes', JSON.stringify({ ...EXTENSION, ...other }));

const all: Installed = {
  extensions: [installed()],
  types: [
    {
      id: 'recipe',
      name: 'Recipe',
      icon: 'text',
      endings: { '.txt': { media_type: 'text/plain; charset=utf-8' } },
      cover: true,
      extension: id,
      version: '1',
      drawing: '',
      missing: [],
      folder: () => '/made-up/cakes',
      code: () => ({ measure: ({ size }) => ({ seconds: size }) }),
    },
  ],
};

/** With a type of files that takes a second to read a byte. */
export const INSTALLED = (): Installed => all;

export const STATUSES = ['to-do', 'doing', 'done'];
/** `doing` is the name of the second one. */
export const statusesWith = (doing: string): Statuses => ({
  statuses: [
    { id: 'to-do', name: 'To do', category: 'to-do' },
    { id: 'doing', name: doing, category: 'in-progress' },
    { id: 'done', name: 'Done', category: 'done' },
  ],
});

const nothing = { project: undefined, properties: undefined, pages: undefined, users: new Map(), tags: new Map() };
export const SETUP = setupOf(
  {
    ...nothing,
    project: { glop: OLDEST, name: 'Bakery', extensions: [{ id: AREA.id, version: OLDEST }] },
    statuses: statusesWith('Doing'),
  },
  all.extensions,
);
/** What its lists can hold. */
export const { collections } = SETUP;
