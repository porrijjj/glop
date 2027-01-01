/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { slotsOf, standings, subtypes } from '#backend/rules/definitions.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import { isWork, movedTypes, workTypes } from '#backend/rules/work.ts';
import { type Kind, kindOfWork, WORK } from './item.ts';
import { type Collection, NAME, type Naming, slotsFor, withLooks } from './collection.ts';
import { guidesOf, helpOf } from './help-lists.ts';
import { forStagedOf, stageOf, typeOf, typesOf } from './of-extensions.ts';
import { finerIn } from './of-finer.ts';
import { addedTo, type Declared, grown, ofStatuses, ofStaged, ofTypes, own } from './of-types.ts';
import { countedLast, Ids, isStanding, isSubtype, type Property, together } from './properties.ts';

/** What happened to records is in order of this. */
const WHEN = own('when');

/** What says which kind of its type a record is comes from the lists of those records, whose extensions have them. */
const noSubtypes = Object.fromEntries(Array.from(subtypes, (id) => [id, []]));

/** The name of the list of assets. */
const ASSETS = 'assets';

const activityOf = (declared: Declared): Collection => ({
  name: 'activity',
  kinds: ['activity'],
  types: ['event'],
  happened: true,
  properties: ofTypes(['event'], { order: WHEN, added: addedTo(declared, 'event'), instead: noSubtypes }),
  order: WHEN,
  slots: {},
});

interface Staged extends Pick<Collection, 'name' | 'kinds' | 'types'> {
  /** What says which of the types each is, by the ID of that. */
  readonly which: Readonly<Record<string, readonly Property[]>>;
  /** What says which finer type a record is of, where that is a property of an extension, by the type of the record. */
  readonly finer?: Readonly<Record<string, Property>>;
  readonly declared: Declared;
  readonly stage: Property;
}

/** Records with stages of one extension. No tab shows only those, but their properties are declared together. */
function stagedOf({ which, finer = {}, declared, stage, ...its }: Staged, named: Naming): Collection {
  const { types } = its;
  const added = addedTo(declared, ...types);
  const instead = {
    ...grown(declared),
    status: [named(ofStaged)],
    ...which,
    stage: [named(stage)],
  };
  const properties = ofTypes(types, { order: NAME, added: [...Object.values(finer), ...added], instead });
  return {
    ...its,
    properties,
    order: NAME,
    slots: slotsFor(types, { added, instead, finer }),
  };
}

/** Its records of finer types, for each type that those belong to. */
const finerBy = (extension: Extension, all: Declared, named: Naming): Collection[] =>
  finerIn(extension, all).map(({ of: { id }, types, which }) => {
    const kind = kindOfWork(id);
    const isBrought = kind === 'brought';
    const its = {
      // Whoever brings the type itself says what that is called
      which: isBrought ? { type: [] } : { [which.id]: [which] },
      ...(isBrought && { finer: { [id]: which } }),
      declared: forStagedOf(extension, all, 'finer'),
      stage: stageOf(extension, types),
    };
    return stagedOf({ ...its, name: isBrought ? 'work' : ASSETS, kinds: [kind], types: [id] }, named);
  });

/** Those that somebody moves by hand, as the statuses of the project say. */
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
  };
}

/** The records of the types it brings itself, which only stand among all work. `status` is that of what somebody moves by hand. */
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
      ? [
          stagedOf(
            { which: { [which.id]: [which] }, declared, stage, name: 'work', kinds: ['brought'], types: staged },
            named,
          ),
        ]
      : []),
    ...(moved.length > 0 ? [movedOf(which, declared, status, moved)] : []),
  ];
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
  // The properties of assets come first, whatever the extensions bring besides
  const finer = [...assets, ...ofFiner.filter((one) => !assets.includes(one))];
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
    all: new Map(all.map((one) => [one.name, one])),
    ids,
    subtypes: new Map(
      Object.entries(work.slots).flatMap(([type, { subtype }]) => (subtype === undefined ? [] : [[type, subtype]])),
    ),
    properties: withLooks(countedLast(together([[NAME], ...all.map((one) => one.properties), [WHEN]])), lists),
  };
}
