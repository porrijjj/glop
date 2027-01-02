/** What a made-up project is about, for tests. */
import { extensionIn, type InstalledExtension, type SavedExtension } from '#backend/files/extension.ts';
import type { Statuses } from '#backend/files/formats.ts';
import { OLDEST } from '#backend/files/edition.ts';
import type { OwnProperty } from '#backend/files/property.ts';
import { VERSION } from '#backend/files/version.ts';
import { RECORD_TABS, SECTIONS } from '#backend/files/section.ts';
import { VIEWS } from '#backend/files/view.ts';
import type { Installed } from './from.ts';
import { NEEDED, OURS, OF_OURS } from './sample-ours.ts';
import { setupOf } from './setup.ts';

export { OURS };
/** What the extension that brings its types says. */
export const EXTENSION = {
  format: 6,
  id: 'cakes',
  name: 'Cakes',
  version: '1.2.0',
  about: 'Bake cakes.',
  needs: [
    { id: 'glopper', version: VERSION },
    { id: 'assets', version: '0.0.0' },
  ],
  stages: ['bake', 'pack'].map((id) => ({
    id,
    name: id,
    goal: 'Do it.',
    done: 'It is done.',
    holds: 'several',
    links: id === 'pack',
  })),
  types: [
    {
      id: 'cake',
      of: 'assets/asset',
      name: 'Cake',
      about: 'Round.',
      stages: ['bake', 'pack'],
      optional: ['pack'],
      approval: { by: ['person'], open_results: 'block' },
    },
  ],
  choices: [
    {
      property: 'assets/tags',
      filter: { 'assets/asset-type': 'cakes/cake' },
      choices: [{ id: 'small', name: 'Small', about: 'For one.' }],
    },
  ],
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
      method: 'manual',
      required: true,
      evidence: false,
    },
  ],
} satisfies SavedExtension & { readonly format: number };
/** That extension on somebody's computer. `other` is what it says besides or instead. */
export const installed = (other: object = {}): InstalledExtension =>
  extensionIn(EXTENSION.id, '/made-up/cakes', JSON.stringify({ ...EXTENSION, ...other }), OURS);

const all: Installed = {
  extensions: [...OURS, installed()],
  outside: [],
  inEvery: [],
  icons: [],
  types: [
    {
      id: 'cakes/recipe',
      name: 'Recipe',
      icon: 'text',
      endings: { '.txt': { media_type: 'text/plain; charset=utf-8' } },
      cover: true,
      extension: EXTENSION.id,
      version: '1',
      drawing: '',
      missing: [],
      folder: () => '/made-up/cakes',
      code: () => ({ measure: ({ size }) => ({ seconds: size }) }),
    },
  ],
  linkTypes: [],
  views: VIEWS,
  sections: SECTIONS,
  recordTabs: [...RECORD_TABS, ...OF_OURS.recordTabs],
  properties: OF_OURS.properties,
  choices: installed().choices.map((more) => Object.assign({}, more, { extension: EXTENSION.id, by: EXTENSION.name })),
  propertyKinds: [],
  guides: [
    {
      id: 'cakes/bake',
      extension: EXTENSION.id,
      name: 'Bake cakes',
      about: 'When you bake.',
      file: 'guides/bake.md',
      folder: '/made-up/cakes',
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

const nothing = {
  project: undefined,
  pages: undefined,
  guides: undefined,
  validations: undefined,
  tools: undefined,
  users: new Map(),
  lost: [],
};
/** One with these properties of its own, and those that its extension brings. */
export const setupWith = (own: readonly OwnProperty[], brought: Installed['properties'] = []) =>
  setupOf(
    {
      ...nothing,
      project: { edition: OLDEST, name: 'Bakery', extensions: [...NEEDED, { id: EXTENSION.id, version: '0.0.0' }] },
      statuses: statusesWith('Doing'),
      properties: { properties: [...own] },
    },
    { ...all, properties: [...all.properties, ...brought] },
  );
export const SETUP = setupWith([]);
/** What its lists can hold. */
export const { collections } = SETUP;
