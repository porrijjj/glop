/** The extension of an asset as it is on this computer, also while nobody here can use it. */
import type { ForAssets } from '#backend/files/for-assets.ts';
import { type AssetTypes, assetTypesOf } from '#backend/rules/asset-type.ts';
import { typesOf } from '#backend/rules/extension.ts';
import { type Sentence, within } from '#backend/rules/sentence.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { type AllInstalled, type Wanted, type WantedHere, wantedOf } from './wanted.ts';

/** An extension of the project, whether anybody can use it here or not. */
export interface ExtensionHere {
  readonly extension: ForAssets;
  /** With everything that fits each. */
  readonly types: AssetTypes;
  /** Why nobody can change its assets, one sentence each. */
  readonly problems: readonly Sentence[];
  /** Set while nobody can use its extension: why nobody knows where its assets stand. Then it has a name and no rules. */
  readonly unknown?: Sentence;
}

const whyFixed =
  ({ name }: Pick<ForAssets, 'name'>) =>
  (why: Sentence): Sentence =>
    within(why, (one) => `Cannot change assets of ${name} until this is fixed: ${one}`);

export const withoutRules = (id: string, name: string): ForAssets => ({
  id,
  name,
  asset_types: [],
  stages: [],
  properties: [],
  validations: [],
  tools: [],
});

const NO_TYPES: AssetTypes = new Map();

/** One that the project needs. None when it brings no asset types. */
function extensionOfWanted({ id, found, why }: WantedHere): ExtensionHere | undefined {
  const { forAssets, name = id, version, problems = [] } = found ?? {};
  // Without a version nobody could read it, so it can be one with asset types
  if (!forAssets && version !== undefined) return undefined;
  if (!forAssets || why !== undefined) {
    const own = withoutRules(id, name);
    const unknown = `Status is unavailable while extension ${name} cannot be loaded`;
    return { extension: own, types: NO_TYPES, problems: [whyFixed(own)(why ?? unknown)], unknown };
  }
  return { extension: forAssets, types: assetTypesOf(forAssets), problems: problems.map(whyFixed(forAssets)) };
}

/** All that a project needs, with the IDs of those that can be used here, and of the others with the reason. */
export function wantedBy(needs: readonly Wanted[], installed: AllInstalled) {
  const wanted = wantedOf(needs, installed);
  return {
    wanted,
    uses: new Set(wanted.flatMap(({ id, why }) => (why === undefined ? id : []))),
    without: new Map(wanted.flatMap(({ id, why }) => (why === undefined ? [] : [[id, why] as const]))),
  };
}

/** Each of them with its address if it has one, and what somebody has to correct about it first. */
export function neededBy(wanted: readonly WantedHere[]) {
  const all = wanted.map((one) => {
    const here = extensionOfWanted(one);
    const { found, why, whyOther, ...needed } = one;
    const own = here?.problems ?? (why === undefined ? (found?.problems ?? []) : [why]);
    // One that is too old says it already
    const problems = whyOther === undefined || why !== undefined ? own : [...own, whyOther];
    const isOther = whyOther !== undefined;
    return { here, extension: Object.assign(needed, { name: found?.name ?? one.id, problems, isOther }) };
  });
  return {
    extensions: all.map(({ extension }) => extension),
    withAssets: new Map(all.flatMap(({ here }) => (here ? [[here.extension.id, here] as const] : []))),
  };
}

/** The asset types of an extension. None while nobody here can use it. */
export const typesHere =
  (withAssets: ReadonlyMap<string, ExtensionHere>, uses: ReadonlySet<string>) =>
  (id: string): string[] | undefined => {
    const { extension = withoutRules(id, id) } = withAssets.get(id) ?? {};
    return uses.has(id) ? typesOf(extension) : undefined;
  };

/** That of an asset whose extension the project doesn't even need, or that brings no asset types. */
function strange(id: string, unknown: Sentence): ExtensionHere {
  return { extension: withoutRules(id, id), types: NO_TYPES, problems: [unknown], unknown };
}

/** Finds the extension of an asset type, whatever an asset says there. `why` says why nobody here can use one. */
export const extensionIn =
  (all: ReadonlyMap<string, ExtensionHere>, why: (id: string) => Sentence | undefined) => (type: string) => {
    const id = extensionOf(type);
    const without = `Extension ${id} defines no asset types. Add them to extension.json or contact its author`;
    return all.get(id) ?? strange(id, why(id) ?? without);
  };
