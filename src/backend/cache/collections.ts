/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { slotsOf, standings, subtypes } from '#backend/rules/definitions.ts';
import { isWork, movedTypes, stagedTypes, workTypes } from '#backend/rules/work.ts';
import { type Kind, WORK } from './item.ts';
import { type Collection, NAME, type Naming, slotsFor, withLooks } from './collection.ts';
import { guidesOf, helpOf } from './help-lists.ts';
import { ASSETS, broughtBy, finerBy } from './lists-of-types.ts';
import { addedTo, type Declared, ofStatuses, ofTypes, own } from './of-types.ts';
import { countedLast, Ids, isStanding, isSubtype, type Property, together } from './properties.ts';

/** What happened to records is in order of this. */
const WHEN = own('when');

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

const factsIn = (all: readonly Collection[], type?: string) => [
  ...new Set(
    all
      .flatMap(({ slots }) => (type === undefined ? Object.values(slots) : (slots[type] ?? [])))
      .flatMap(({ facts = [] }) => facts),
  ),
];
/** What a card shows of these types. One that no list is about yet shows what the others do. */
const shownOf = (types: readonly string[], all: readonly Collection[]) => ({
  slots: Object.fromEntries(
    types.map((type) => {
      const isKnown = all.some(({ slots }) => type in slots);
      const subtype = all.map(({ slots }) => slots[type]?.subtype).find((id) => id !== undefined);
      return [
        type,
        {
          ...slotsOf(type),
          ...(subtype !== undefined && { subtype }),
          facts: factsIn(all, isKnown ? type : undefined),
        },
      ];
    }),
  ),
});

const stagedIn = (all: readonly Collection[]) => [...new Set(all.flatMap(({ staged = [] }) => staged))];

/** The type whose words stand for all of them together: the only one that none of the others nest under. */
function calledOf(types: readonly string[], properties: readonly Property[]): Pick<Collection, 'called'> {
  const above = new Set(properties.flatMap(({ nests, from }) => (nests && from !== undefined ? from : [])));
  const [called, ...others] = types.filter((type) => !above.has(type));
  return called !== undefined && others.length === 0 ? { called } : {};
}

/** Several with the same name as one. */
function every(all: readonly Collection[]): Collection[] {
  const [first] = all;
  const types = [...new Set(all.flatMap((one) => one.types))];
  const properties = together(all.map((one) => one.properties));
  const called = first?.isMixed === true ? {} : calledOf(types, properties);
  return first ? [{ ...first, ...called, types, staged: stagedIn(all), properties, ...shownOf(types, all) }] : [];
}

/** Everything that is open, done or canceled. That is also a record with stages while nobody has its extension, and what nobody can read. */
function workOf(all: readonly Collection[]): Collection {
  const work = all.filter(({ types }) => types.some(isWork));
  const types = [...new Set([...workTypes, ...work.flatMap((one) => one.types)])];
  return {
    name: 'work',
    kinds: WORK,
    types,
    staged: [...stagedTypes, ...stagedIn(work)],
    isMixed: true,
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
  };
}

/** Where work stands. */
const [OF_WORK] = standings;

/** Every record there is. Only work can be filtered by where it stands, since two properties with the same name couldn't be told apart. */
function recordsOf(all: readonly Collection[]): Collection {
  const types = [...new Set(all.flatMap((one) => one.types))];
  return {
    name: 'records',
    kinds: [...new Set(all.flatMap(({ kinds }) => kinds))],
    types,
    staged: stagedIn(all),
    isMixed: true,
    properties: together(all.map((one) => one.properties)).filter((one) => !isStanding(one) || one.id === OF_WORK),
    order: NAME,
    ...shownOf(types, all),
  };
}

/** Every collection of a project, by its name. */
export interface Collections {
  readonly all: ReadonlyMap<string, Collection>;
  readonly ids: Ids;
  /** Every property there is, once. */
  readonly properties: readonly Property[];
  /** The ID of what says which kind of its type a record is, by the types of work that have one. */
  readonly subtypes: ReadonlyMap<string, string>;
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
  const ofFiner = declared.extensions.flatMap((one) => finerBy(one, declared, naming(one.id)));
  const assets = ofFiner.filter(({ name }) => name === ASSETS);
  const ofOthers = ofFiner.filter((one) => !assets.includes(one));
  // The properties of assets come first, whatever the extensions bring besides
  const finer = [...assets, ...ofOthers];
  const brought = declared.extensions.flatMap((one) => broughtBy(one, declared, naming(one.id), status));
  const help = [...declared.extensions, ...(declared.own ?? [])].flatMap((one) =>
    helpOf(one, declared, naming(one.id)),
  );
  const ofKind = (kind: Kind) => help.filter(({ kinds }) => kinds.includes(kind));
  // An event of an asset says itself what that was, and for any other its record does
  const types = finer.map((one) =>
    one.properties
      .filter(isSubtype)
      .map((its) => (subtypes.has(its.id) ? its : Object.assign({}, its, { ofRecord: its.id }))),
  );
  const activity = activityOf(declared);
  const lists = [tasks, team, ...finer, ...brought, ...help];
  const work = workOf([...finer, ...brought, tasks, team]);
  const listed = Map.groupBy([...brought, ...ofOthers], ({ name }) => name);
  const others = [...every(ofKind('validations')), ...every(ofKind('tools')), guidesOf(declared)];
  const all = [
    tasks,
    team,
    work,
    ...every(assets),
    ...others,
    recordsOf([work, team, ...others]),
    { ...activity, properties: together([...types, activity.properties]) },
  ];
  return {
    // One of Glopper counts more than an extension with its name, whose author has to choose another ID
    all: new Map([...Array.from(listed.values()).flatMap(every), ...all].map((one) => [one.name, one])),
    ids,
    subtypes: new Map(
      Object.entries(work.slots).flatMap(([type, { subtype }]) => (subtype === undefined ? [] : [[type, subtype]])),
    ),
    properties: withLooks(countedLast(together([[NAME], ...all.map((one) => one.properties), [WHEN]])), lists),
  };
}
