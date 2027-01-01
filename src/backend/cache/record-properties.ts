/** The properties that records can have saved values for: those of Glopper, and those that a project and its extensions add. */
import { entriesFor } from '#backend/files/entries.ts';
import { PROJECT, PROPERTIES } from '#backend/files/places.ts';
import type { Properties } from '#backend/files/formats.ts';
import { type BroughtProperty, choicesIn, forSubtypes, isGrowing, type OwnProperty } from '#backend/files/property.ts';
import { isLostIn, type Shared, unread } from '#backend/files/read.ts';
import { type Added, OF_GLOPPER } from './added.ts';
import { type InstalledHere, kindsFor } from './for-page.ts';
import { grownBy, wrongChoices } from './grown-choices.ts';
import { kindOf, typesFrom } from './property-kinds.ts';
import { notNeeded } from './wanted.ts';

type Sentence = ReturnType<typeof notNeeded>;
/** What is wrong with a property of the project. */
interface Notice {
  readonly name: string;
  readonly why: Sentence;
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
  /** The same with those of Glopper, which come first. */
  readonly withOwn: readonly Added[];
  /** Why nobody here can use an extension that a value names, or the project's own properties without one. None for one that is here. */
  readonly whyWithout: (extension: string) => Sentence | undefined;
  /** Whether nothing else says that this extension is missing, since the project doesn't need it. */
  readonly isStrange: (extension: string) => boolean;
  /** Whether this extension can name what the other one brings. */
  readonly isNeeded: (extension: string, by: string) => boolean;
}

/** Those of the extensions that the project uses, with what comes with Glopper as the `first`. */
function broughtIn({ extensions, properties }: InstalledHere, uses: ReadonlySet<string>) {
  const ours = new Set(extensions.flatMap(({ id, origin }) => (origin === 'Glopper' ? id : [])));
  return Object.groupBy(entriesFor(properties, uses), ({ extension }) => (ours.has(extension) ? 'first' : 'last'));
}

/**
 * Those of extensions that come with Glopper stand first, then its own, and then what somebody installed, by the ID of each
 * extension. The notices are about `properties.json`.
 */
export function addedBy(
  { properties: own, choices: more = [] }: Properties,
  installed: InstalledHere,
  { uses, without, lost }: Here,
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
  const notices: Notice[] = [];
  const brought = installed.choices.filter(({ extension }) => uses.has(extension));
  const grownFor = ({ id }: { readonly id: string }) => ({ choices: grownBy(id, brought, more), grows: true as const });
  const added = (one: OwnProperty | BroughtProperty, isOwn: boolean): Added => {
    const { is, notice, extension = '' } = kindOf(one, kinds, whyWithout);
    // Of an extension that the project needs, something else says already that it is missing
    if (isOwn && notice !== undefined && !without.has(extension)) notices.push(notice);
    const { filter: _, choices, details_only: detailsOnly, clear_on_fork: clearOnFork, ...said } = one;
    return {
      ...said,
      ...typesFrom(one),
      ...forSubtypes(one),
      ...(choices !== undefined && (isGrowing(one) ? grownFor(one) : { choices: choicesIn(one) })),
      ...(detailsOnly && { detailsOnly }),
      ...(clearOnFork && { clearOnFork }),
      ...is,
    };
  };
  const { first = [], last = [] } = broughtIn(installed, uses);
  const allOf = (some: readonly BroughtProperty[]) => some.map((one) => added(one, false));
  const all = [...allOf(first), ...own.map((one) => added(one, true)), ...allOf(last)];
  const grown = OF_GLOPPER.map((one) => (one.grows ? Object.assign({}, one, grownFor(one)) : one));
  return {
    all,
    withOwn: [...grown, ...all],
    whyWithout,
    isStrange,
    isNeeded: (extension, by) =>
      installed.extensions.some(({ id, needs }) => id === by && needs.some((one) => one.id === extension)),
    notices: [...notices, ...wrongChoices(more, installed, whyWithout, without)],
  };
}
