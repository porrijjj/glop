/** The properties that a project and its extensions add to epics, tasks and assets, as one list. */
import type { Drawing } from '#backend/files/drawn.ts';
import { entriesFor } from '#backend/files/entries.ts';
import { PROJECT, PROPERTIES } from '#backend/files/places.ts';
import {
  type BroughtProperty,
  kindOfGlopper,
  type OwnProperty,
  type PropertyKind,
  typesOf,
  whyUnusable,
} from '#backend/files/property.ts';
import { isLostIn, type Shared, unread } from '#backend/files/read.ts';
import { takenBy } from '#backend/rules/lists.ts';
import type { RecordProperty } from '#backend/rules/properties.ts';
import { extensionOf, ownId } from '#backend/rules/whole-ids.ts';
import { type InstalledHere, kindsFor } from './for-page.ts';
import { notNeeded } from './wanted.ts';

type Sentence = ReturnType<typeof notNeeded>;
/** What is wrong with a property of the project. */
interface Notice {
  readonly name: string;
  readonly why: Sentence;
}

export interface Added extends RecordProperty {
  /** The property it stands right after or before. */
  readonly after?: string;
  readonly before?: string;
  /** What draws its values, when an extension does. */
  readonly drawing?: Drawing;
}

/** What the project has of its extensions. */
interface Here {
  /** Those that can be used, by their ID. */
  readonly uses: ReadonlySet<string>;
  /** Why nobody here can use the others that it needs. */
  readonly without: ReadonlyMap<string, Sentence>;
  /** The shared files that nobody can read. */
  readonly lost: Shared['lost'];
}

export interface AddedProperties {
  readonly all: readonly Added[];
  /** Why nobody here can use an extension that a value names, or the project's own properties without one. None for one that is here. */
  readonly whyWithout: (extension: string) => Sentence | undefined;
  /** Whether nothing else says that this extension is missing, since the project doesn't need it. */
  readonly isStrange: (extension: string) => boolean;
}

type Kind = Pick<Added, 'kind' | 'drawing' | 'fixed'>;

/** Without the extension of its kind, a value stays as it is and is shown as text. So does that of a property that is wrong itself. */
function kindOf(one: OwnProperty | BroughtProperty, kinds: readonly PropertyKind[], why: Why) {
  const { kind, name } = one;
  const unusable = whyUnusable(one);
  if (unusable !== undefined) {
    const place = 'extension' in one ? `Extension ${one.extension}` : PROPERTIES;
    return { is: { kind: 'text', fixed: `${place}: ${unusable}` } satisfies Kind };
  }
  const own = kindOfGlopper(kind);
  if (own) return { is: { kind: own } satisfies Kind };
  const found = kinds.find(({ id }) => id === kind);
  if (found) return { is: { kind: found.as, drawing: found } satisfies Kind };
  const extension = extensionOf(kind);
  const wrong = why(extension) ?? `Extension ${extension} has no property kind ${ownId(kind)}`;
  return {
    is: { kind: 'text', fixed: wrong } satisfies Kind,
    notice: { name, why: wrong },
    extension,
  };
}
type Why = AddedProperties['whyWithout'];

/** Its own come first, and those of extensions by their ID. The notices are about `properties.json`. */
export function addedBy(
  own: readonly OwnProperty[],
  installed: InstalledHere,
  { uses, without, groups, lost }: Here & { readonly groups: Parameters<typeof takenBy>[0] },
): AddedProperties & { readonly notices: readonly Notice[] } {
  const isStrange = (extension: string) => !uses.has(extension) && !without.has(extension);
  const whyNoOwn = isLostIn(lost, PROPERTIES) ? unread('Properties are', PROPERTIES) : undefined;
  const whyNot = (extension: string) =>
    isLostIn(lost, PROJECT)
      ? unread(`Extension ${extension} is`, PROJECT)
      : (without.get(extension) ?? notNeeded(extension, installed));
  const whyWithout = (extension: string) => {
    if (extension === '') return whyNoOwn;
    return uses.has(extension) ? undefined : whyNot(extension);
  };
  const kinds = kindsFor(installed, uses);
  const isTaken = takenBy(groups);
  const notices: Notice[] = [];
  /** A tag group of assets keeps its ID and its name, so nobody has to tell the two apart. */
  const typesLeft = (one: OwnProperty): string[] => {
    const types = typesOf(one);
    if (!types.includes('asset') || isTaken(one).length === 0) return types;
    notices.push({
      name: one.name,
      why: 'conflicts with an asset tag group ID or name. Use a different ID and name',
    });
    return types.filter((type) => type !== 'asset');
  };
  const added = (one: OwnProperty | BroughtProperty, isOwn: boolean): Added => {
    const { is, notice, extension = '' } = kindOf(one, kinds, whyWithout);
    // Of an extension that the project needs, something else says already that it is missing
    if (isOwn && notice !== undefined && !without.has(extension)) notices.push(notice);
    return { ...one, types: isOwn ? typesLeft(one) : typesOf(one), ...is };
  };
  return {
    all: [
      ...own.map((one) => added(one, true)),
      ...entriesFor(installed.properties, uses).map((one) => added(one, false)),
    ],
    whyWithout,
    isStrange,
    notices,
  };
}
