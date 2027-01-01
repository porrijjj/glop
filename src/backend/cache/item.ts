/** What a list can show, as the cache saves it. */
import { BROUGHT } from '#backend/rules/definitions.ts';
import type { Row } from '#backend/rules/calculated.ts';
import type { Named } from '#backend/rules/nesting.ts';
import type { Used } from '#backend/rules/uses.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';
import { everyWork, hasStages, workTypes } from '#backend/rules/work.ts';
import type { Fact } from './database.ts';

/**
 * What an item is, for finding all of a collection. No collection has `deleted` work,
 * of which only the ID and the name are known. What is `brought` has a type of an extension. Work that is `unread` has a file that nobody can read, so it has no type.
 */
export type Kind =
  | 'tasks'
  | 'assets'
  | 'brought'
  | 'team'
  | 'validations'
  | 'tools'
  | 'guides'
  | 'activity'
  | 'deleted'
  | 'unread';

/** What has a status category. */
export const WORK: readonly Kind[] = ['assets', 'brought', 'tasks', 'unread'];
/** Those kinds in a condition in SQL. */
export const inSql = (kinds: readonly Kind[]): string => `(${kinds.map((kind) => `'${kind}'`).join(', ')})`;
/** That of work. */
export const kindOfWork = (type: string): Kind => {
  if (isWhole(type)) return 'brought';
  return hasStages(type) ? 'assets' : 'tasks';
};

const COULD_BE: ReadonlyMap<Kind, readonly string[]> = new Map([
  ...Map.groupBy(workTypes, kindOfWork),
  ['brought', [BROUGHT]],
  ['unread', everyWork],
]);
/** The types that work of a kind can have while nobody can read it. */
export const couldBe = (kind: Kind): readonly string[] => COULD_BE.get(kind) ?? [];

/** The users or records that a property holds. */
export interface Refers {
  /** The ID and the name of the property in the project. */
  readonly property: string;
  readonly called: string;
  /** What each of them has to be. */
  readonly of: readonly string[];
  /** Whether it can also be the name of somebody who isn't on the team. */
  readonly others: boolean;
  readonly all: readonly string[];
  /** Why nobody can tell which guides the project has, while that is so. */
  readonly whyNoGuides?: string;
  /** They are links in a text, so one that leads nowhere is only left out. */
  readonly isFromText?: true;
}

/** What a record says that others are worked out from. */
export interface Own {
  readonly name: string;
  readonly row: Omit<Row, 'id' | 'type'>;
  /** The records it sits under, by the property that says so. */
  readonly names: Named;
  /** What it says for each property that holds users or records, without sitting under any of them. */
  readonly refers?: readonly Refers[];
  /** Whether it is wrong to name it, because somebody deleted it. */
  readonly isDeleted?: true;
  /** The records whose files it uses. */
  readonly uses?: readonly string[];
}

export type Facts = Readonly<Record<string, Fact | readonly Fact[]>>;

export interface Item {
  readonly id: string;
  readonly kind: Kind;
  /** Left out while its file can't be read. */
  readonly type?: string;
  /** The record an event happened to. Any other item is its own. */
  readonly record: string;
  readonly name: string;
  /** Puts items in order when it is compared as a text: what `sortKey` makes of a name, or a moment. */
  readonly order: string;
  /** What somebody could look for, besides the names of its choices. */
  readonly words: readonly string[];
  /** By the IDs that properties and choices have in the project. */
  readonly facts: Facts;
  /** What else is shown of it. */
  readonly row: object;
  readonly own?: Own;
  /** The steps of others that it uses, with what those said. */
  readonly uses?: readonly Used[];
}

/** Without those that say nothing. */
export const filled = <Of>(all: Readonly<Record<string, Of | undefined>>): Record<string, Of> =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the filter leaves out what is undefined
  Object.fromEntries(Object.entries(all).filter(([, one]) => one !== undefined)) as Record<string, Of>;
