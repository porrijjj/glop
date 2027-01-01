/** The lists of the types of work that extensions bring. */
import type { Extension } from '#backend/rules/shapes.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { type Collection, NAME, type Naming, slotsFor } from './collection.ts';
import { kindOfWork } from './item.ts';
import { forStagedOf, stageOf, typeOf, typesOf } from './of-extensions.ts';
import { finerIn } from './of-finer.ts';
import { addedTo, type Declared, grown, ofStaged, ofTypes } from './of-types.ts';
import type { Property } from './properties.ts';

/** The name of the list of assets. */
export const ASSETS = 'assets';

interface Staged extends Pick<Collection, 'name' | 'kinds' | 'types' | 'isByType' | 'isMixed'> {
  /** What says which of the types each is, by the ID of that. */
  readonly which: Readonly<Record<string, readonly Property[]>>;
  /** What says which finer type a record is of, where that is a property of an extension, by the type of the record. */
  readonly finer?: Readonly<Record<string, Property>>;
  readonly declared: Declared;
  readonly stage: Property;
}

/** Records with stages of one extension, whose properties are declared together. */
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
    staged: types,
    properties,
    order: NAME,
    slots: slotsFor(types, { added, instead, finer }),
  };
}

/** Its records of finer types, for each type that those belong to. */
export const finerBy = (extension: Extension, all: Declared, named: Naming): Collection[] =>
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
    return stagedOf({ ...its, name: isBrought ? extensionOf(id) : ASSETS, kinds: [kind], types: [id] }, named);
  });

/** Those that somebody moves by hand, as the statuses of the project say. */
function movedOf({ which, declared, ...its }: Omit<Staged, 'stage' | 'finer'>, status: Property): Collection {
  const { types } = its;
  const added = addedTo(declared, ...types);
  const instead = { ...grown(declared), status: [status], ...which, stage: [] };
  const properties = ofTypes(types, { order: NAME, added, instead });
  return {
    ...its,
    properties,
    order: NAME,
    slots: slotsFor(types, { added, instead }),
  };
}

/** The records of the types it brings itself: those with stages, and those that somebody moves by hand, with this `status`. */
export function broughtBy(extension: Extension, all: Declared, named: Naming, status: Property): Collection[] {
  const { staged, moved } = typesOf(extension);
  const which = typeOf(extension, all);
  const declared = forStagedOf(extension, all, 'own');
  const stage = stageOf(
    extension,
    extension.types.filter(({ of }) => of === undefined),
  );
  const its = {
    name: extension.id,
    kinds: ['brought'],
    isByType: true,
    isMixed: staged.length > 0 && moved.length > 0,
    which: { [which.id]: [which] },
    declared,
  } as const;
  return [
    ...(staged.length > 0 ? [stagedOf({ ...its, stage, types: staged }, named)] : []),
    ...(moved.length > 0 ? [movedOf({ ...its, types: moved }, status)] : []),
  ];
}
