/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { ALL_WORK, slotsOf, standings } from '#backend/rules/definitions.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import { isWork } from '#backend/rules/work.ts';
import { type Kind, WORK } from './item.ts';
import { type Collection, NAME, type Naming, slotsFor, withLooks } from './collection.ts';
import { guidesOf, helpOf } from './help-lists.ts';
import { broughtBy, finerBy } from './lists-of-types.ts';
import { addedTo, type Declared, ofStatuses, ofTypes, own } from './of-types.ts';
import { countedLast, Ids, isStanding, isSubtype, type Property, together } from './properties.ts';

/** What happened to records is in order of this. */
const WHEN = own('when');

/** An event doesn't say which kind of its type the record is that it happened to. That record does. */
const ofRecord = (one: Property) => Object.assign({}, one, { ofRecord: one.id });

/** Only what says of which type their records are. */
const typesOf = (all: readonly Collection[]) =>
  all.map(({ properties }) => properties.filter(({ id }) => id === 'type'));

/** What happened to the records of these lists. Those say of which types they can be. */
function activityOf(
  declared: Declared,
  lists: Readonly<Record<'finer' | 'ours' | 'installed', readonly Collection[]>>,
): Collection {
  const ofEvent = ofTypes(['event'], { order: WHEN, added: addedTo(declared, 'event') });
  const finer = lists.finer.map(({ properties }) => properties.filter(isSubtype).map(ofRecord));
  return {
    name: 'activity',
    kinds: ['activity'],
    types: ['event'],
    happened: true,
    properties: together([...typesOf(lists.ours), ...finer, ofEvent, ...typesOf(lists.installed)]),
    order: WHEN,
    slots: {},
  };
}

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

/**
 * Everything that is open, done or canceled. That is also a record with stages while nobody has its extension, and what nobody can
 * read. The types of `first` come before all others. While there is no type, a tab can still be about what all work has.
 */
function workOf(all: readonly Collection[], first: readonly Collection[], common: readonly Property[]): Collection {
  const work = all.filter(({ types }) => types.some(isWork));
  const types = [...new Set(work.flatMap((one) => one.types))];
  return {
    name: 'work',
    kinds: WORK,
    types,
    staged: stagedIn(work),
    isMixed: true,
    properties: together([
      ...typesOf(first),
      [own('type')],
      ...(work.length > 0 ? work.map((one) => one.properties) : [common]),
    ]),
    order: NAME,
    ...shownOf(types, work),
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

const saysFiner = ({ properties }: Collection) =>
  properties.some((one) => isSubtype(one) && (one.choices ?? []).length > 0);

/**
 * The lists of work, which extensions have. `general` has those of them that are about types of which there are finer ones. Each of
 * those has a list that says more, so such a list comes last and is no card of its own.
 */
function listsOfTypes(declared: Declared, naming: (owner: string) => Naming, status: Property) {
  const isOurs = (id: string) => declared.withGlopper?.has(id) === true;
  const all = declared.extensions.flatMap((one) => finerBy(one, declared, naming(one.id)));
  const withFiner = new Set(all.filter(saysFiner).flatMap(({ types }) => types));
  const isGeneral = ({ types }: Collection) => types.every((type) => withFiner.has(type));
  const ofFiner = all.filter((one) => saysFiner(one) || !isGeneral(one));
  // Each of them is called like the extension of the type that they are finer ones of
  const finer = [...ofFiner.filter(({ name }) => isOurs(name)), ...ofFiner.filter(({ name }) => !isOurs(name))];
  const broughtIn = (some: readonly Extension[]) =>
    some.flatMap((one) => broughtBy(one, declared, naming(one.id), status));
  const ours = broughtIn(declared.extensions.filter(({ id }) => isOurs(id)));
  const installed = broughtIn(declared.extensions.filter(({ id }) => !isOurs(id)));
  return { finer, ours, installed, general: new Set([...ours, ...installed].filter(isGeneral)) };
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
  const team = teamOf(declared);
  const { finer, ours, installed, general } = listsOfTypes(declared, naming, status);
  const help = [...declared.extensions, ...(declared.own ?? [])].flatMap((one) =>
    helpOf(one, declared, naming(one.id)),
  );
  const ofKind = (kind: Kind) => help.filter(({ kinds }) => kinds.includes(kind));
  const common = ofTypes([ALL_WORK], {
    order: NAME,
    added: addedTo(declared, ALL_WORK),
    instead: { type: [], status: [status], stage: [] },
  });
  const work = workOf([...finer, ...installed, ...ours, team], ours, common);
  const specific = [...ours, ...installed].filter((one) => !general.has(one));
  const listed = Map.groupBy([...specific, ...finer, ...general], ({ name }) => name);
  const others = [...every(ofKind('validations')), ...every(ofKind('tools')), guidesOf(declared)];
  const all = [
    team,
    work,
    ...others,
    recordsOf([work, team, ...others]),
    activityOf(declared, { finer, ours, installed }),
  ];
  return {
    // One of Glopper counts more than an extension with its name, whose author has to choose another ID
    all: new Map([...Array.from(listed.values()).flatMap(every), ...all].map((one) => [one.name, one])),
    ids,
    subtypes: new Map(
      Object.entries(work.slots).flatMap(([type, { subtype }]) => (subtype === undefined ? [] : [[type, subtype]])),
    ),
    properties: withLooks(countedLast(together([[NAME], ...[...ours, ...all].map((one) => one.properties), [WHEN]])), [
      team,
      ...finer,
      ...specific,
      ...help,
    ]),
  };
}
