/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { looksOf } from '#backend/rules/pills.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import { OF_ASSETS } from '#backend/rules/statuses.ts';
import { besideExtension } from '#backend/rules/tags.ts';
import { isWork, workTypes } from '#backend/rules/work.ts';
import {
  addedTo,
  AT,
  DATES,
  type Declared,
  NAME,
  ofActivity,
  ofStatuses,
  ofTags,
  ofTasks,
  ofTeam,
  stageOf,
  statusOf,
  typeOf,
  YES_OR_NO,
} from './declared.ts';
import type { Kind } from './item.ts';
import { countedLast, Ids, isOfUsers, isStatus, type Property, together, withCalculated } from './properties.ts';

export interface Collection {
  readonly name: string;
  readonly kinds: readonly Kind[];
  /** The types its records can have. */
  readonly types: readonly string[];
  /** They are what happened to records, and no records themselves. */
  readonly happened?: true;
  /** The type whose words stand for all of them together, when there is one. */
  readonly called?: string;
  readonly properties: readonly Property[];
  /** What its items are in order of by themselves: their names, or when they happened. */
  readonly order: Property;
  /** Those a card shows, in order. */
  readonly shows: readonly string[];
  /** Those that only a table shows too. */
  readonly inTable?: readonly string[];
  /** What a table calls the description, when it is a column of its own. */
  readonly column?: string;
}

const idsOf = (properties: readonly Property[]) => properties.map(({ id }) => id);

const isOnCards = (one: Property) =>
  ['date', 'choice', 'share'].includes(one.kind) && (one.names !== true || isOfUsers(one));
/** Of those that somebody adds, a card shows what looks the same on each: a pill, a user, a date or a bar. */
const onCards = (added: readonly Property[]) => idsOf(added.filter(isOnCards));
/** A table has room for records, links and moments as well. */
const onlyInTable = (added: readonly Property[]) =>
  idsOf(added.filter((one) => ['date-time', 'choice', 'link'].includes(one.kind) && !isOnCards(one)));

/** Gives properties the IDs they have in the project. */
type Naming = (all: readonly Property[]) => Property[];

const activityOf = (named: Naming): Collection => ({
  name: 'activity',
  kinds: ['activity'],
  types: ['event'],
  happened: true,
  properties: named(withCalculated(ofActivity, ['event'])),
  order: AT,
  shows: [],
});

/** Work of some types. What all work has stands around what only these have, on cards as well. */
function workWith(types: readonly string[], status: Property, own: readonly Property[], shows: readonly string[]) {
  const properties = withCalculated([status, ...own, ...DATES], types);
  const known = new Set(idsOf(properties));
  const all = [status.id, 'assignee', ...shows, 'progress', 'open-work', 'comments', 'at'];
  return { types, properties, order: NAME, shows: all.filter((id) => known.has(id)) };
}

/** The assets of one extension. No tab shows only those, but their properties are declared together. */
function assetsOf(extension: Extension, declared: Declared, named: Naming, added: readonly Property[]): Collection {
  const { own } = besideExtension(extension, declared);
  const tags = ofTags([...(extension.tag_groups ?? []), ...own.tag_groups], [...extension.tags, ...own.tags]);
  const [status, type, stage] = named([statusOf(OF_ASSETS), typeOf(extension, declared), stageOf(extension)]);
  if (!status || !type || !stage) throw new Error('an extension with asset types always has these');
  return {
    name: 'assets',
    kinds: ['assets'],
    ...workWith(['asset'], status, [type, ...named(tags), stage, ...added], [stage.id, ...onCards(added)]),
    inTable: onlyInTable(added),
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

const showsOf = (all: readonly Collection[]) => ({
  shows: [...new Set(all.flatMap((one) => one.shows))],
  inTable: [...new Set(all.flatMap(({ inTable = [] }) => inTable))],
});

/** Those of every extension as one. */
function every(all: readonly Collection[]): Collection[] {
  const [first] = all;
  return first ? [{ ...first, properties: together(all.map((one) => one.properties)), ...showsOf(all) }] : [];
}

/** Everything that is open, done or canceled. An asset is work too while nobody has its extension. */
function workOf(all: readonly Collection[]): Collection {
  const own = all.filter(({ types }) => types.some(isWork));
  return {
    name: 'work',
    kinds: [...new Set<Kind>(['assets', ...own.flatMap(({ kinds }) => kinds)])],
    types: workTypes,
    properties: together(own.map((one) => one.properties)),
    order: NAME,
    ...showsOf(own),
  };
}

function tasksOf(declared: Declared, named: Naming): Collection {
  const added = addedTo(declared, 'epic', 'task');
  const all = workWith(['epic', 'task'], ofStatuses(declared), ofTasks(declared), onCards(added));
  const inTable = onlyInTable(added);
  return { name: 'tasks', kinds: ['tasks'], called: 'task', ...all, inTable, properties: named(all.properties) };
}

const teamOf = (named: Naming): Collection => ({
  name: 'team',
  kinds: ['team'],
  types: ['user'],
  // Its status has the name of that of work, and is another one
  properties: withCalculated(named(ofTeam), ['user']),
  order: NAME,
  shows: ['user-status', 'user-type', 'manager', 'open-work'],
});

/** Each choice of these is a label from a fixed list. A status is not, and neither is a name. */
const isPills = (one: Property) => one.kind === 'choice' && !isStatus(one) && one.names !== true;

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
      ids.in(owner, all);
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
