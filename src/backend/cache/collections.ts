/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { type Places, placesOf } from '#backend/rules/definitions.ts';
import { looksOf } from '#backend/rules/pills.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import { OF_ASSETS } from '#backend/rules/statuses.ts';
import { besideExtension } from '#backend/rules/tags.ts';
import { isWork, workTypes } from '#backend/rules/work.ts';
import type { Kind } from './item.ts';
import { ofTags, stageOf, typeOf } from './of-extensions.ts';
import { addedTo, type Declared, ofStatuses, ofTypes, own, statusOf } from './of-types.ts';
import { countedLast, Ids, isOfUsers, isStatus, type Property, together } from './properties.ts';

/** What records are in order of, and what happened to them. */
const NAME = own('name');
const WHEN = own('when');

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
  /** What a card shows of each type, with what somebody adds among its facts. */
  readonly places: Readonly<Record<string, Places>>;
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
/** Numbers are there to compare, so every one is only in a table. Of those that somebody adds it has room for records, links and moments as well. */
const onlyInTable = (all: readonly Property[], added: readonly Property[]) => [
  ...idsOf(all.filter(({ kind }) => kind === 'number')),
  ...idsOf(added.filter((one) => ['date-time', 'choice', 'link'].includes(one.kind) && !isOnCards(one))),
];

/** Gives properties the IDs they have in the project. */
type Naming = (all: readonly Property[]) => Property[];

const activityOf = (declared: Declared, named: Naming): Collection => ({
  name: 'activity',
  kinds: ['activity'],
  types: ['event'],
  happened: true,
  // The asset types are those of the assets, whose extensions have them
  properties: named(
    ofTypes(['event'], { order: WHEN, added: addedTo(declared, 'event'), instead: { 'asset-type': [] } }),
  ),
  order: WHEN,
  places: {},
});

interface More {
  readonly added?: readonly Property[];
  readonly instead?: Readonly<Record<string, readonly Property[]>>;
}

/** What each of these types says, with every tag group in the place of the tags. */
const placesFor = (types: readonly string[], { added = [], instead = {} }: More): Collection['places'] =>
  Object.fromEntries(
    types.map((type) => {
      const places = placesOf(type);
      const facts = (places.facts ?? []).flatMap((id) => (instead[id] ? idsOf(instead[id]) : id));
      return [type, { ...places, facts: [...facts, ...onCards(added)] }];
    }),
  );

/** The assets of one extension. No tab shows only those, but their properties are declared together. */
function assetsOf(extension: Extension, declared: Declared, named: Naming, added: readonly Property[]): Collection {
  const ofProject = besideExtension(extension, declared).own;
  const groups = [...(extension.tag_groups ?? []), ...ofProject.tag_groups];
  const tags = ofTags(groups, [...extension.tags, ...ofProject.tags]);
  const [status, type, stage] = named([statusOf(OF_ASSETS), typeOf(extension, declared), stageOf(extension)]);
  if (!status || !type || !stage) throw new Error('an extension with asset types always has these');
  const instead = { status: [status], 'asset-type': [type], tags: named(tags), stage: [stage] };
  const properties = ofTypes(['asset'], { order: NAME, added, instead });
  return {
    name: 'assets',
    kinds: ['assets'],
    types: ['asset'],
    properties,
    order: NAME,
    places: placesFor(['asset'], { added, instead }),
    inTable: onlyInTable(properties, added),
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
  const [needed, on] = [named([own('needed')]), named([own('on')])];
  const instead = { 'asset-type': [type], tags, stage: [stage], needed, on };
  return [
    {
      name: 'validations',
      kinds: ['validations'],
      types: ['validation'],
      properties: ofTypes(['validation'], { order: NAME, instead }),
      order: NAME,
      places: placesFor(['validation'], { instead }),
      column: 'Proves',
    },
    {
      name: 'tools',
      kinds: ['tools'],
      types: ['tool'],
      properties: ofTypes(['tool'], { order: NAME, instead }),
      order: NAME,
      places: placesFor(['tool'], { instead }),
      column: 'Use',
    },
  ];
}

const factsIn = (all: readonly Collection[], type?: string) => [
  ...new Set(
    all
      .flatMap(({ places }) => (type === undefined ? Object.values(places) : (places[type] ?? [])))
      .flatMap(({ facts = [] }) => facts),
  ),
];
/** What a card shows of these types, and a table besides. One that no list is about yet shows what the others do. */
const shownOf = (types: readonly string[], all: readonly Collection[]) => ({
  places: Object.fromEntries(
    types.map((type) => {
      const isKnown = all.some(({ places }) => type in places);
      return [type, { ...placesOf(type), facts: factsIn(all, isKnown ? type : undefined) }];
    }),
  ),
  inTable: [...new Set(all.flatMap(({ inTable = [] }) => inTable))],
});

/** Those of every extension as one. */
function every(all: readonly Collection[]): Collection[] {
  const [first] = all;
  return first
    ? [{ ...first, properties: together(all.map((one) => one.properties)), ...shownOf(first.types, all) }]
    : [];
}

/** Everything that is open, done or canceled. An asset is work too while nobody has its extension. */
function workOf(all: readonly Collection[]): Collection {
  const work = all.filter(({ types }) => types.some(isWork));
  return {
    name: 'work',
    kinds: [...new Set<Kind>(['assets', ...work.flatMap(({ kinds }) => kinds)])],
    types: workTypes,
    properties: together(work.map((one) => one.properties)),
    order: NAME,
    ...shownOf(workTypes, work),
  };
}

function tasksOf(declared: Declared, named: Naming): Collection {
  const added = addedTo(declared, 'epic', 'task');
  const types = ['epic', 'task'];
  const properties = ofTypes(types, { order: NAME, added, instead: { status: [ofStatuses(declared)] } });
  return {
    name: 'tasks',
    kinds: ['tasks'],
    called: 'task',
    types,
    properties: named(properties),
    order: NAME,
    places: placesFor(types, { added }),
    inTable: onlyInTable(properties, added),
  };
}

/** Only these get the IDs that others can share. Its status has the name of that of work, and is another one. */
const SHARED_BY_TEAM = ['user-type', 'manager'];
function teamOf(declared: Declared, named: Naming): Collection {
  const added = named(addedTo(declared, 'user'));
  const instead = Object.fromEntries(
    named(SHARED_BY_TEAM.map(own)).map((one, at) => [SHARED_BY_TEAM[at] ?? '', [one]]),
  );
  const properties = ofTypes(['user'], { order: NAME, added, instead });
  return {
    name: 'team',
    kinds: ['team'],
    types: ['user'],
    properties,
    order: NAME,
    places: placesFor(['user'], { added }),
    inTable: onlyInTable(properties, added),
  };
}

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
  const ofOurs = naming('');
  // What the project calls its own comes first, so its IDs stay as they are
  const tasks = tasksOf(declared, ofOurs);
  const team = teamOf(declared, ofOurs);
  const added = ofOurs(addedTo(declared, 'asset'));
  const assets = declared.extensions.map((one) => assetsOf(one, declared, naming(one.id), added));
  const help = declared.extensions.flatMap((one) => helpOf(one, declared, naming(one.id)));
  const ofKind = (kind: Kind) => help.filter(({ kinds }) => kinds.includes(kind));
  const types = assets.map((one) => one.properties.filter(({ id }) => id === 'asset-type'));
  const activity = activityOf(declared, ofOurs);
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
    properties: withLooks(countedLast(together([[NAME], ...all.map((one) => one.properties), [WHEN]])), lists),
  };
}
