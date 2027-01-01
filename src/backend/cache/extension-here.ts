/** The extension of a record as it is on this computer, also while nobody here can use it. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { ForWork } from '#backend/files/for-work.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { type Possible, recordsIn, type TypesById, stagedTypesOf } from '#backend/rules/staged-type.ts';
import { type Sentence, within } from '#backend/rules/sentence.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { type AllInstalled, type Wanted, type WantedHere, wantedOf } from './wanted.ts';
import { type Own, withOwn } from './with-own.ts';

/** An extension of the project, whether anybody can use it here or not. */
export interface ExtensionHere {
  readonly extension: ForWork;
  /** With everything that fits each. */
  readonly types: TypesById;
  /** Why nobody can change its records, one sentence each. */
  readonly problems: readonly Sentence[];
  /** What else is wrong with the extension. */
  readonly others: readonly Sentence[];
  /** Set while nobody can use its extension: why nobody knows where its records stand. Then it has a name and no rules. */
  readonly unknown?: Sentence;
  /** Set for a record that isn't what its subtype belongs to now: why. Then its type isn't in `types`, as if it was gone. */
  readonly unfit?: string;
}

/** What a record says it is, with the type that says which stages it has. */
type Says = Pick<SavedStaged, 'type' | 'stagedType'>;

const whyFixed =
  ({ name }: Pick<ForWork, 'name'>) =>
  (why: Sentence): Sentence =>
    within(why, (one) => `Cannot change work from ${name} until this is fixed: ${one}`);

/** What is wrong with it that keeps nobody from working, or only from setting steps to Done. */
function othersOf({ name, problems, stopping, wrong, forWork }: InstalledExtension): string[] {
  const its = (forWork?.others.types ?? []).length > 0 ? 'affected by' : 'from';
  const noneDone = new Set(wrong.flatMap(({ why }) => why));
  return problems
    .filter((one) => !stopping.includes(one))
    .map((one) =>
      noneDone.has(one) ? `Steps ${its} ${name} cannot be set to Done until this is fixed: ${one}` : `${name}: ${one}`,
    );
}

export const withoutRules = (id: string, name: string): ForWork => ({
  id,
  name,
  types: [],
  stages: [],
  properties: [],
  validations: [],
  tools: [],
  others: { types: [], stages: [] },
});

const NO_TYPES: TypesById = new Map();

/** One that the project needs. None when it brings no types. */
function extensionOfWanted({ id, found, why }: WantedHere): ExtensionHere | undefined {
  const { forWork, name = id, version } = found ?? {};
  // Without a version nobody could read it, so it can be one with types
  if (!forWork && version !== undefined) return undefined;
  if (!found || !forWork || why !== undefined) {
    const own = withoutRules(id, name);
    const unknown = `Status is unavailable while extension ${name} cannot be loaded`;
    return { extension: own, types: NO_TYPES, problems: [whyFixed(own)(why ?? unknown)], others: [], unknown };
  }
  const problems = found.stopping.map(whyFixed(forWork));
  return { extension: forWork, types: stagedTypesOf(forWork, found.wrong), problems, others: othersOf(found) };
}

/** All that a project needs, with the IDs of those that can be used here, and of the others with the reason. */
export function wantedBy(needs: readonly Wanted[], installed: AllInstalled) {
  const wanted = wantedOf(needs, installed);
  return {
    wanted,
    uses: new Set(wanted.flatMap(({ id, why }) => (why === undefined ? id : []))),
    without: new Map(wanted.flatMap(({ id, why }) => (why === undefined ? [] : [[id, why] as const]))),
    /** What the other extensions on this computer have for records. */
    unused: installed.extensions.flatMap(({ id, forWork = [] }) => (needs.some((one) => one.id === id) ? [] : forWork)),
  };
}

/**
 * Each of them with its address if it has one, and what somebody has to correct about it first. Their types have what the
 * project brings itself for them.
 */
export function neededBy(wanted: readonly WantedHere[], project: Own) {
  const all = wanted.map((one) => {
    const here = extensionOfWanted(one);
    const { found, why, whyOther, ...needed } = one;
    const without: readonly Sentence[] = why === undefined ? (found?.problems ?? []) : [why];
    const own = here ? [...here.problems, ...here.others] : without;
    // One that is too old says it already
    const problems = whyOther === undefined || why !== undefined ? own : [...own, whyOther];
    const isOther = whyOther !== undefined;
    return { here, extension: Object.assign(needed, { name: found?.name ?? one.id, problems, isOther }) };
  });
  return {
    extensions: all.map(({ extension }) => extension),
    ...withOwn(
      all.flatMap(({ here }) => here ?? []),
      wanted,
      project,
    ),
  };
}

/** The types of an extension. None while nobody here can use it. */
export const typesHere =
  (withTypes: ReadonlyMap<string, ExtensionHere>, uses: ReadonlySet<string>) =>
  (id: string): Possible[] | undefined => {
    const { extension = withoutRules(id, id) } = withTypes.get(id) ?? {};
    return uses.has(id) ? recordsIn(extension) : undefined;
  };

/** That of a record whose extension the project doesn't even need, or that brings no types. */
function strange(id: string, unknown: Sentence): ExtensionHere {
  return { extension: withoutRules(id, id), types: NO_TYPES, problems: [unknown], others: [], unknown };
}

/** A record keeps what it says while an update makes its subtype one of another type. Nobody can say what it has to be then. */
function fitting(here: ExtensionHere, { type, stagedType }: Says): ExtensionHere {
  const found = here.types.get(stagedType);
  if (!found || found.record.type === type) return here;
  const inVersion = `in the installed version of ${here.extension.name}. Install a version where it is`;
  const unfit =
    type === stagedType
      ? `${found.name} is not a type of its own ${inVersion}`
      : `${found.name} is not a subtype of ${type} ${inVersion}`;
  return { ...here, types: new Map([...here.types].filter(([id]) => id !== stagedType)), unfit };
}

/** Finds the extension of a record, whatever that says it is. `why` says why nobody here can use one. */
export const extensionIn =
  (all: ReadonlyMap<string, ExtensionHere>, why: (id: string) => Sentence | undefined) =>
  (says: Says): ExtensionHere => {
    const id = extensionOf(says.stagedType);
    const without = `Extension ${id} defines no types. Add them to extension.json or contact its author`;
    return fitting(all.get(id) ?? strange(id, why(id) ?? without), says);
  };
