/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { type Slots, slotsOf, subtypes } from '#backend/rules/definitions.ts';
import { looksOf } from '#backend/rules/pills.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import { OF_ASSETS } from '#backend/rules/statuses.ts';
import { isWork, movedTypes, stagedTypes, workTypes } from '#backend/rules/work.ts';
import { type Kind, WORK } from './item.ts';
import { appliesTo, askedBy, finerOf, forStagedOf, hasFiner, stageOf, typeOf, typesOf } from './of-extensions.ts';
import { addedTo, type Declared, grown, ofStatuses, ofTypes, own, statusOf } from './of-types.ts';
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
  readonly slots: Readonly<Record<string, Slots>>;
  /** Those that only a table shows too. */
  readonly inTable?: readonly string[];
  /** What a table calls the description, when it is a column of its own. */
  readonly column?: string;
}

const idsOf = (properties: readonly Property[]) => properties.map(({ id }) => id);

const isOnCards = (one: Property) =>
  ['date', 'choice', 'share'].includes(one.kind) && (one.names !== true || isOfUsers(one));
/** Of those that somebody adds, a card shows what looks the same on each: a pill, a user, a date or a bar. */
const onCards = (added: readonly Property[]) => idsOf(added.filter((one) => !one.detailsOnly && isOnCards(one)));
/** Numbers are there to compare, so every one is only in a table. Of those that somebody adds it has room for records, links and moments as well. */
const onlyInTable = (all: readonly Property[], added: readonly Property[]) => [
  ...idsOf(all.filter(({ kind, detailsOnly }) => kind === 'number' && !detailsOnly)),
  ...idsOf(
    added.filter((one) => ['date-time', 'choice', 'link'].includes(one.kind) && !one.detailsOnly && !isOnCards(one)),
  ),
];

/** Gives the choices of a property the IDs they have in the project. */
type Naming = (one: Property) => Property;

/** What says which kind of its type a record is comes from the lists of those records, whose extensions have them. */
const noSubtypes = Object.fromEntries(Array.from(subtypes, (id) => [id, []]));

const activityOf = (declared: Declared): Collection => ({
  name: 'activity',
  kinds: ['activity'],
  types: ['event'],
  happened: true,
  properties: ofTypes(['event'], { order: WHEN, added: addedTo(declared, 'event'), instead: noSubtypes }),
  order: WHEN,
  slots: {},
});

interface More {
  readonly added?: readonly Property[];
  readonly instead?: Readonly<Record<string, readonly Property[]>>;
}

/** What each of these types says, with everything that stands in the place of one of its own. */
const slotsFor = (types: readonly string[], { added = [], instead = {} }: More): Collection['slots'] =>
  Object.fromEntries(
    types.map((type) => {
      const slots = slotsOf(type);
      const facts = (slots.facts ?? []).flatMap((id) => (instead[id] ? idsOf(instead[id]) : id));
      return [type, { ...slots, facts: [...facts, ...onCards(added)] }];
    }),
  );

interface Staged extends Pick<Collection, 'name' | 'kinds' | 'types'> {
  /** What says which of the types each is. */
  readonly which: Property;
  readonly declared: Declared;
  readonly stage: Property;
}

/** Records with stages of one extension. No tab shows only those, but their properties are declared together. */
function stagedOf({ which, declared, stage, ...its }: Staged, named: Naming): Collection {
  const { types } = its;
  const added = addedTo(declared, ...types);
  const instead = {
    ...grown(declared),
    status: [named(statusOf(OF_ASSETS))],
    [which.id]: [which],
    stage: [named(stage)],
  };
  const properties = ofTypes(types, { order: NAME, added, instead });
  return {
    ...its,
    properties,
    order: NAME,
    slots: slotsFor(types, { added, instead }),
    inTable: onlyInTable(properties, added),
  };
}

/** Its assets, if it has any asset type. */
function assetsOf(extension: Extension, all: Declared, named: Naming): Collection[] {
  if (!hasFiner(extension)) return [];
  const stage = stageOf(
    extension,
    extension.types.filter(({ of }) => of !== undefined),
  );
  const its = { which: finerOf(extension, all), declared: forStagedOf(extension, all, 'finer'), stage };
  return [stagedOf({ ...its, name: 'assets', kinds: ['assets'], types: stagedTypes }, named)];
}

/** Those that somebody moves by hand, as the project says for its tasks. */
function movedOf(which: Property, declared: Declared, status: Property, types: readonly string[]): Collection {
  const added = addedTo(declared, ...types);
  const instead = { ...grown(declared), status: [status], [which.id]: [which], stage: [] };
  const properties = ofTypes(types, { order: NAME, added, instead });
  return {
    name: 'work',
    kinds: ['brought'],
    types,
    properties,
    order: NAME,
    slots: slotsFor(types, { added, instead }),
    inTable: onlyInTable(properties, added),
  };
}

/** The records of the types it brings itself, which only stand among all work. `status` is that of the tasks of the project. */
function broughtBy(extension: Extension, all: Declared, named: Naming, status: Property): Collection[] {
  const { staged, moved } = typesOf(extension);
  const which = typeOf(extension, all);
  const declared = forStagedOf(extension, all, 'own');
  const stage = stageOf(
    extension,
    extension.types.filter(({ of }) => of === undefined),
  );
  return [
    ...(staged.length > 0
      ? [stagedOf({ which, declared, stage, name: 'work', kinds: ['brought'], types: staged }, named)]
      : []),
    ...(moved.length > 0 ? [movedOf(which, declared, status, moved)] : []),
  ];
}

/** What an extension has to work with. */
function helpOf(extension: Extension, declared: Declared, named: Naming): Collection[] {
  const subtype = appliesTo(extension, declared);
  const instead = {
    ...askedBy(extension, declared),
    [subtype.id]: [subtype],
    stage: [named(stageOf(extension, extension.types))],
  };
  return [
    {
      name: 'validations',
      kinds: ['validations'],
      types: ['validation'],
      properties: ofTypes(['validation'], { order: NAME, instead }),
      order: NAME,
      slots: slotsFor(['validation'], { instead }),
      column: 'Proves',
    },
    {
      name: 'tools',
      kinds: ['tools'],
      types: ['tool'],
      properties: ofTypes(['tool'], { order: NAME, instead }),
      order: NAME,
      slots: slotsFor(['tool'], { instead }),
      column: 'Use',
    },
  ];
}

const factsIn = (all: readonly Collection[], type?: string) => [
  ...new Set(
    all
      .flatMap(({ slots }) => (type === undefined ? Object.values(slots) : (slots[type] ?? [])))
      .flatMap(({ facts = [] }) => facts),
  ),
];
/** What a card shows of these types, and a table besides. One that no list is about yet shows what the others do. */
const shownOf = (types: readonly string[], all: readonly Collection[]) => ({
  slots: Object.fromEntries(
    types.map((type) => {
      const isKnown = all.some(({ slots }) => type in slots);
      return [type, { ...slotsOf(type), facts: factsIn(all, isKnown ? type : undefined) }];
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

/** Everything that is open, done or canceled. That is also a record with stages while nobody has its extension, and what nobody can read. */
function workOf(all: readonly Collection[]): Collection {
  const work = all.filter(({ types }) => types.some(isWork));
  const types = [...new Set([...workTypes, ...work.flatMap((one) => one.types)])];
  return {
    name: 'work',
    kinds: WORK,
    types,
    properties: together(work.map((one) => one.properties)),
    order: NAME,
    ...shownOf(types, work),
  };
}

function tasksOf(declared: Declared, status: Property): Collection {
  const added = addedTo(declared, ...movedTypes);
  const properties = ofTypes(movedTypes, { order: NAME, added, instead: { status: [status] } });
  return {
    name: 'tasks',
    kinds: ['tasks'],
    called: 'task',
    types: movedTypes,
    properties,
    order: NAME,
    slots: slotsFor(movedTypes, { added }),
    inTable: onlyInTable(properties, added),
  };
}

function teamOf(declared: Declared): Collection {
  const added = addedTo(declared, 'user');
  const properties = ofTypes(['user'], { order: NAME, added });
  return {
    name: 'team',
    kinds: ['team'],
    types: ['user'],
    properties,
    order: NAME,
    slots: slotsFor(['user'], { added }),
    inTable: onlyInTable(properties, added),
  };
}

const guides: Collection = {
  name: 'guides',
  kinds: ['guides'],
  types: ['guide'],
  properties: ofTypes(['guide'], { order: NAME }),
  order: NAME,
  slots: slotsFor(['guide'], {}),
  column: 'When to read',
};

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
    (one) =>
      ids.in(owner, one);
  // What the project calls its own comes first, so its IDs stay as they are
  const status = naming('')(ofStatuses(declared));
  const tasks = tasksOf(declared, status);
  const team = teamOf(declared);
  const assets = declared.extensions.flatMap((one) => assetsOf(one, declared, naming(one.id)));
  const brought = declared.extensions.flatMap((one) => broughtBy(one, declared, naming(one.id), status));
  const help = declared.extensions.flatMap((one) => helpOf(one, declared, naming(one.id)));
  const ofKind = (kind: Kind) => help.filter(({ kinds }) => kinds.includes(kind));
  const types = assets.map((one) => one.properties.filter(({ id }) => subtypes.has(id)));
  const activity = activityOf(declared);
  const lists = [tasks, team, ...assets, ...brought, ...help];
  const all = [
    tasks,
    team,
    workOf([...assets, ...brought, tasks, team]),
    ...every(assets),
    ...every(ofKind('validations')),
    ...every(ofKind('tools')),
    guides,
    { ...activity, properties: together([...types, activity.properties]) },
  ];
  return {
    all: new Map(all.map((one) => [one.name, one])),
    ids,
    properties: withLooks(countedLast(together([[NAME], ...all.map((one) => one.properties), [WHEN]])), lists),
  };
}
