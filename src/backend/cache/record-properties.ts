/** The properties that a project and its extensions add to epics, tasks and assets, as one list. */
import type { Drawing } from '#backend/files/drawn.ts';
import { entriesFor } from '#backend/files/entries.ts';
import { PROJECT, PROPERTIES } from '#backend/files/places.ts';
import type { BroughtProperty, OwnProperty } from '#backend/files/property.ts';
import { isLostIn, type Shared, unread } from '#backend/files/read.ts';
import { takenBy } from '#backend/rules/lists.ts';
import type { RecordProperty } from '#backend/rules/properties.ts';
import { type InstalledHere, kindsFor } from './for-page.ts';
import { kindOf, typesFrom } from './property-kinds.ts';
import { notNeeded } from './wanted.ts';

type Sentence = ReturnType<typeof notNeeded>;
/** What is wrong with a property of the project. */
interface Notice {
  readonly name: string;
  readonly why: Sentence;
}

export interface Added extends RecordProperty {
  /** Where the values of each of those types come from. */
  readonly from: ReturnType<typeof typesFrom>['from'];
  /** Why nobody can tell where its values come from. */
  readonly wrong?: string;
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
  const isLeft = (one: OwnProperty): ((type: string) => boolean) => {
    if (!Object.hasOwn(one.types, 'asset') || isTaken(one).length === 0) return () => true;
    notices.push({
      name: one.name,
      why: 'conflicts with an asset tag group ID or name. Use a different ID and name',
    });
    return (type) => type !== 'asset';
  };
  const added = (one: OwnProperty | BroughtProperty, isOwn: boolean): Added => {
    const { is, notice, extension = '' } = kindOf(one, kinds, whyWithout);
    // Of an extension that the project needs, something else says already that it is missing
    if (isOwn && notice !== undefined && !without.has(extension)) notices.push(notice);
    return { ...one, ...typesFrom(one, isOwn ? isLeft(one) : () => true), ...is };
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
