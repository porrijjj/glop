/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { definitions } from '#backend/rules/definitions.ts';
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

const activityOf = (named: Naming): Collection => ({
  name: 'activity',
  kinds: ['activity'],
  types: ['event'],
  properties: named(withCalculated(ofActivity, ['event'])),
  order: AT,
  shows: [],
});

/** The assets of one extension. No tab shows only those, but their properties are declared together. */
function assetsOf(extension: Extension, declared: Declared, named: Naming, added: readonly Property[]): Collection {
  const { own } = besideExtension(extension, declared);
  const tags = ofTags([...(extension.tag_groups ?? []), ...own.tag_groups], [...extension.tags, ...own.tags]);
  const [status, type, stage] = named([statusOf(OF_ASSETS), typeOf(extension, declared), stageOf(extension)]);
  if (!status || !type || !stage) throw new Error('an extension with asset types always has these');
  return {
    name: 'assets',
    kinds: ['assets'],
    types: ['asset'],
    properties: withCalculated([status, type, ...named(tags), stage, ...added, ...DATES], ['asset']),
    order: NAME,
    shows: [status.id, stage.id, ...onCards(added), 'progress', 'comments', 'at'],
  };
}

/** What an extension has to work with. */
function helpOf(extension: Extension, declared: Declared, named: Naming): Collection[] {
  const [type, stage, ...tags] = named([
    typeOf(extension, declared),
    stageOf(extension),
    ...ofTags(extension.tag_groups ?? [], extension.tags),
  ]);
  if (!type || !stage) throw new Error('an extension with asset types always has these');
  const yesOrNo = named(YES_OR_NO);
  const own = [type, ...tags, stage];
  const shows = idsOf([type, stage, ...tags]);
  return [
    {
      name: 'validations',
      kinds: ['validations'],
      types: ['validation'],
      properties: withCalculated([...own, ...yesOrNo], []),
      order: NAME,
      shows: [...idsOf(yesOrNo), ...shows],
      column: 'Proves',
    },
    {
      name: 'tools',
      kinds: ['tools'],
      types: ['tool'],
      properties: withCalculated(own, []),
      order: NAME,
      shows,
      column: 'Use',
    },
  ];
}

const showsOf = (all: readonly Collection[]) => [...new Set(all.flatMap((one) => one.shows))];

/** Those of every extension as one. */
function every(all: readonly Collection[]): Collection[] {
  const [first] = all;
  return first ? [{ ...first, properties: together(all.map((one) => one.properties)), shows: showsOf(all) }] : [];
}

/** What says that a record is work: it has a status category. */
const COUNTED = definitions.calculated.find(({ how }) => how === 'status-category')?.for ?? {};

/** Everything that is open, done or canceled. An asset is work too while nobody has its extension. */
function workOf(all: readonly Collection[]): Collection {
  const own = all.filter(({ types }) => types.some((type) => type in COUNTED));
  return {
    name: 'work',
    kinds: [...new Set<Kind>(['assets', ...own.flatMap(({ kinds }) => kinds)])],
    types: definitions.types.map(({ id }) => id).filter((id) => id in COUNTED),
    properties: together(own.map((one) => one.properties)),
    order: NAME,
    shows: showsOf(own),
  };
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
  // What the project calls its own comes first, so its IDs stay as they are
  const tasks = tasksOf(declared, own);
  const team = teamOf(own);
  const added = own(addedTo(declared, 'asset'));
  const assets = declared.extensions.map((one) => assetsOf(one, declared, naming(one.id), added));
  const help = declared.extensions.flatMap((one) => helpOf(one, declared, naming(one.id)));
  const ofKind = (kind: Kind) => help.filter(({ kinds }) => kinds.includes(kind));
  const types = assets.map((one) => one.properties.filter(({ id }) => id === 'asset-type'));
  const activity = activityOf(own);
  const lists = [tasks, team, ...assets, ...help];
  const all = [
    tasks,
    team,
    workOf([...assets, tasks, team]),
    ...every(assets),
    ...every(ofKind('validations')),
    ...every(ofKind('tools')),
    { ...activity, properties: together([...types, activity.properties]) },
  ];
  return {
    all: new Map(all.map((one) => [one.name, one])),
    ids,
    properties: withLooks(countedLast(together([[NAME], ...all.map((one) => one.properties)])), lists),
  };
}
