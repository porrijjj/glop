/** The lists of records a project has, each with its properties. A tab shows the records of one of them. */
import { slotsOf, standings, subtypes } from '#backend/rules/definitions.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import { OF_STAGED } from '#backend/rules/statuses.ts';
import { isWork, movedTypes, stagedTypes, workTypes } from '#backend/rules/work.ts';
import { type Kind, WORK } from './item.ts';
import { type Collection, NAME, type Naming, slotsFor, withLooks } from './collection.ts';
import { guidesOf, helpOf } from './help-lists.ts';
import { finerOf, forStagedOf, hasFiner, stageOf, typeOf, typesOf } from './of-extensions.ts';
import { addedTo, type Declared, grown, ofStatuses, ofTypes, own, statusOf } from './of-types.ts';
import { countedLast, Ids, isStanding, type Property, together } from './properties.ts';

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
    status: [named(statusOf(OF_STAGED))],
    [which.id]: [which],
    stage: [named(stage)],
  };
  const properties = ofTypes(types, { order: NAME, added, instead });
  return {
    ...its,
    properties,
    order: NAME,
    slots: slotsFor(types, { added, instead }),
  };
}

/** Its records of a finer type, if it has any such type. */
function assetsOf(extension: Extension, all: Declared, named: Naming): Collection[] {
  if (!hasFiner(extension)) return [];
  const stage = stageOf(
    extension,
    extension.types.filter(({ of }) => of !== undefined),
  );
  const its = { which: finerOf(extension, all), declared: forStagedOf(extension, all, 'finer'), stage };
  return [stagedOf({ ...its, name: 'assets', kinds: ['assets'], types: stagedTypes }, named)];
}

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
      ? [stagedOf({ which, declared, stage, name: 'work', kinds: ['brought'], types: staged }, named)]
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
      return [type, { ...slotsOf(type), facts: factsIn(all, isKnown ? type : undefined) }];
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
  const help = [...declared.extensions, ...(declared.own ?? [])].flatMap((one) =>
    helpOf(one, declared, naming(one.id)),
  );
  const ofKind = (kind: Kind) => help.filter(({ kinds }) => kinds.includes(kind));
  const types = assets.map((one) => one.properties.filter(({ id }) => subtypes.has(id)));
  const activity = activityOf(declared);
  const lists = [tasks, team, ...assets, ...brought, ...help];
  const work = workOf([...assets, ...brought, tasks, team]);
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
    properties: withLooks(countedLast(together([[NAME], ...all.map((one) => one.properties), [WHEN]])), lists),
  };
}
