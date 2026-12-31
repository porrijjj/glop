/** The properties that records can have saved values for: those of Glopper, and those that a project and its extensions add. */
import { entriesFor } from '#backend/files/entries.ts';
import { PROJECT, PROPERTIES } from '#backend/files/places.ts';
import type { Properties } from '#backend/files/formats.ts';
import {
  type BroughtChoices,
  type BroughtProperty,
  choicesIn,
  forSubtypes,
  type MoreChoices,
  type OwnProperty,
} from '#backend/files/property.ts';
import { isLostIn, type Shared, unread } from '#backend/files/read.ts';
import type { Choice } from '#backend/rules/shapes.ts';
import { type Added, OF_GLOPPER } from './added.ts';
import { type InstalledHere, kindsFor } from './for-page.ts';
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
}

/** The choices of one of Glopper's. When two have the same name, that of an extension says whose it is. */
function grownBy(property: string, brought: readonly BroughtChoices[], own: readonly MoreChoices[]): Choice[] {
  const ofProject = own.filter((one) => one.property === property).flatMap((one) => choicesIn(one));
  const others = brought
    .filter((one) => one.property === property)
    .flatMap((one) => choicesIn(one, one.extension).map((choice) => ({ choice, by: one.by })));
  const names = [...ofProject, ...others.map(({ choice }) => choice)].map(({ name }) => name.toLowerCase());
  const isShared = (name: string) => names.filter((one) => one === name.toLowerCase()).length > 1;
  return [
    ...others.map(({ choice, by }) =>
      isShared(choice.name) ? Object.assign({}, choice, { name: `${choice.name} (${by})` }) : choice,
    ),
    ...ofProject,
  ];
}

/** Its own come first, and those of extensions by their ID. The notices are about `properties.json`. */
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
  const added = (one: OwnProperty | BroughtProperty, isOwn: boolean): Added => {
    const { is, notice, extension = '' } = kindOf(one, kinds, whyWithout);
    // Of an extension that the project needs, something else says already that it is missing
    if (isOwn && notice !== undefined && !without.has(extension)) notices.push(notice);
    const { filter: _, choices, details_only: detailsOnly, clear_on_fork: clearOnFork, ...said } = one;
    return {
      ...said,
      ...typesFrom(one),
      ...forSubtypes(one),
      ...(choices && { choices: choicesIn(one) }),
      ...(detailsOnly && { detailsOnly }),
      ...(clearOnFork && { clearOnFork }),
      ...is,
    };
  };
  const all = [
    ...own.map((one) => added(one, true)),
    ...entriesFor(installed.properties, uses).map((one) => added(one, false)),
  ];
  const brought = installed.choices.filter(({ extension }) => uses.has(extension));
  const grown = OF_GLOPPER.map((one) =>
    one.grows ? Object.assign({}, one, { choices: grownBy(one.id, brought, more) }) : one,
  );
  return {
    all,
    withOwn: [...grown, ...all],
    whyWithout,
    isStrange,
    notices,
  };
}
