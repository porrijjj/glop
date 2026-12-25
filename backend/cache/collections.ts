/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { looksOf } from '#backend/rules/pills.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import { OF_ASSETS } from '#backend/rules/statuses.ts';
import { besideExtension } from '#backend/rules/tags.ts';
import {
  addedTo,
  AT,
  DATES,
  type Declared,
  NAME,
  ofActivity,
  ofTags,
  ofTasks,
  ofTeam,
  stageOf,
  statusOf,
  typeOf,
  YES_OR_NO,
} from './declared.ts';
import type { Kind } from './item.ts';
import { countedLast, Ids, type Property, together, withCalculated } from './properties.ts';

export interface Collection {
  readonly name: string;
  readonly kinds: readonly Kind[];
  /** The types its records can have. */
  readonly types: readonly string[];
  /** The type whose words stand for all of them together, when there is one. */
  readonly called?: string;
  /** Only what is of this area. An empty one is for what belongs to none. */
  readonly area?: string;
  readonly properties: readonly Property[];
  /** What its items are in order of by themselves: their names, or when they happened. */
  readonly order: Property;
  /** Those a card and a table show, in order. */
  readonly shows: readonly string[];
  /** What a table calls the description, when it is a column of its own. */
  readonly column?: string;
}

const idsOf = (properties: readonly Property[]) => properties.map(({ id }) => id);

/** Of those that somebody adds, a card and a table show what looks the same on each: a pill, a date or a bar. */
const onCards = (added: readonly Property[]) =>
  idsOf(added.filter(({ kind }) => ['date', 'choice', 'share'].includes(kind)));

/** Gives properties the IDs they have in the project. */
type Naming = (all: readonly Property[]) => Property[];

const activityOf = (named: Naming, name: string): Collection => ({
  name,
  kinds: ['activity'],
  types: ['event'],
  properties: named(withCalculated(ofActivity, ['event'])),
  order: AT,
  shows: [],
});

function assetsOf(extension: Extension, declared: Declared, named: Naming, added: readonly Property[]): Collection {
  const { own } = besideExtension(extension, declared);
  const tags = ofTags([...(extension.tag_groups ?? []), ...own.tag_groups], [...extension.tags, ...own.tags]);
  const [status, type, stage] = named([statusOf(OF_ASSETS), typeOf(extension), stageOf(extension)]);
  if (!status || !type || !stage) throw new Error('an extension with asset types always has these');
  return {
    name: `${extension.id}.assets`,
    kinds: ['assets'],
    types: ['asset'],
    area: extension.id,
    properties: withCalculated([status, type, ...named(tags), stage, ...added, ...DATES], ['asset']),
    order: NAME,
    shows: [status.id, stage.id, ...onCards(added), 'progress', 'comments', 'at'],
  };
}

/** What an extension has to work with. */
function helpOf(extension: Extension, named: Naming): Collection[] {
  const [type, stage, ...tags] = named([
    typeOf(extension),
    stageOf(extension),
    ...ofTags(extension.tag_groups ?? [], extension.tags),
  ]);
  if (!type || !stage) throw new Error('an extension with asset types always has these');
  const yesOrNo = named(YES_OR_NO);
  const own = [type, ...tags, stage];
  const shows = idsOf([type, stage, ...tags]);
  const both = { area: extension.id, order: NAME };
  return [
    {
      ...both,
      name: `${extension.id}.validations`,
      kinds: ['validations'],
      types: ['validation'],
      properties: withCalculated([...own, ...yesOrNo], []),
      shows: [...idsOf(yesOrNo), ...shows],
      column: 'Proves',
    },
    {
      ...both,
      name: `${extension.id}.tools`,
      kinds: ['tools'],
      types: ['tool'],
      properties: withCalculated(own, []),
      shows,
      column: 'Use',
    },
  ];
}

/** Those of every extension as one. */
function every(name: string, [first, ...others]: readonly Collection[]): Collection[] {
  if (!first) return [];
  const all = [first, ...others];
  const { area: _, ...rest } = first;
  return [
    {
      ...rest,
      name,
      properties: together(all.map((one) => one.properties)),
      shows: [...new Set(all.flatMap((one) => one.shows))],
    },
  ];
}

function tasksOf(declared: Declared, named: Naming): Collection {
  return {
    name: 'tasks',
    kinds: ['tasks'],
    types: ['epic', 'task'],
    called: 'task',
    properties: named(withCalculated(ofTasks(declared), ['epic', 'task'])),
    order: NAME,
    shows: [
      'status',
      'assignee',
      ...onCards(addedTo(declared, 'epic', 'task')),
      'progress',
      'open-work',
      'comments',
      'at',
    ],
  };
}

const teamOf = (named: Naming): Collection => ({
  name: 'team',
  kinds: ['team'],
  types: ['user'],
  properties: named(withCalculated(ofTeam, ['user'])),
  order: NAME,
  shows: ['status', 'user-type', 'manager', 'open-work'],
});

/** Each choice of these is a label from a fixed list. A status is not, and neither is a name. */
const isPills = ({ id, kind, names }: Property) => kind === 'choice' && id !== 'status' && names !== true;

/** The same properties, those shown as pills with a color and an icon. */
function withLooks(properties: readonly Property[], collections: readonly Collection[]): Property[] {
  const cards = collections.map((one) => idsOf(one.properties.filter(isPills)));
  const looks = looksOf(properties.filter(isPills), cards);
  return properties.map((property) => ({ ...property, ...looks.get(property.id) }));
}

/** Every collection of a project, by its name. */
export interface Collections {
  readonly all: ReadonlyMap<string, Collection>;
  readonly ids: Ids;
  /** Every property there is, once. */
  readonly properties: readonly Property[];
}

export function collectionsOf(declared: Declared): Collections {
  const ids = new Ids();
  const naming =
    (owner: string): Naming =>
    (all) =>
      all.map((property) => ids.in(owner, property));
  const own = naming('');
  const area: Property = {
    id: 'area',
    name: 'Area',
    kind: 'choice',
    names: true,
    choices: declared.extensions.map(({ id, name }) => ({ id, name })),
  };
  // What the project calls its own comes first, so its IDs stay as they are
  const tasks = tasksOf(declared, own);
  const team = teamOf(own);
  const added = own(addedTo(declared, 'asset'));
  const assets = declared.extensions.map((one) => assetsOf(one, declared, naming(one.id), added));
  const help = declared.extensions.flatMap((one) => helpOf(one, naming(one.id)));
  const ofKind = (kind: Kind) => help.filter(({ kinds }) => kinds.includes(kind));
  const types = assets.map((one) => one.properties.filter(({ id }) => id === 'asset-type'));
  const activity = activityOf(own, 'activity');
  const work: Collection = {
    name: 'work',
    kinds: ['assets', 'tasks'],
    types: ['epic', 'task', 'asset'],
    properties: together([[area], ...assets.map((one) => one.properties), tasks.properties]),
    order: NAME,
    shows: [...new Set([...assets, tasks].flatMap((one) => one.shows))],
  };
  const lists = [tasks, team, ...assets, ...help];
  const all = [
    ...lists,
    work,
    ...every('assets', assets),
    ...every('validations', ofKind('validations')),
    ...every('tools', ofKind('tools')),
    { ...activity, properties: together([[area], ...types, activity.properties]) },
    { ...activity, name: 'tasks.activity', area: '' },
    ...declared.extensions.map(({ id }) => ({ ...activity, name: `${id}.activity`, area: id })),
  ];
  return {
    all: new Map(all.map((one) => [one.name, one])),
    ids,
    properties: withLooks(countedLast(together([[NAME, area], ...all.map((one) => one.properties)])), lists),
  };
}
