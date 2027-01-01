/** A property that records can have saved values for, and those that Glopper itself has. */
import type { Drawing } from '#backend/files/drawn.ts';
import { definitions, type OwnProperty } from '#backend/rules/definitions.ts';
import type { RecordProperty } from '#backend/rules/shapes.ts';
import type { typesFrom } from './property-kinds.ts';

export interface Added extends RecordProperty {
  /** Where the values of each of those types come from. */
  readonly from: ReturnType<typeof typesFrom>['from'];
  /** Why nobody can tell where its values come from. */
  readonly wrong?: string;
  /** The property it stands right after or before. */
  readonly after?: string;
  readonly before?: string;
  /** Records nest under the one that they name here. */
  readonly nests?: true;
  /** What Activity says of a change. */
  readonly change?: NonNullable<OwnProperty['change']>;
  /** What draws its values, when an extension does. */
  readonly drawing?: Drawing;
  /** Only an open record shows it, and no card and no table. */
  readonly detailsOnly?: true;
  /** A fork begins without the value of its origin. */
  readonly clearOnFork?: true;
}

export const OF_GLOPPER: readonly Added[] = definitions.properties.flatMap(
  ({ types: all, kind, choices, clear_on_fork: clearOnFork, ...one }) => {
    const from = Object.fromEntries(Object.entries(all).filter(([, its]) => its !== 'field'));
    const types = Object.keys(from);
    const calculated = types.filter((type) => from[type] !== 'saved');
    const savedWithoutSteps = types.filter((type) => {
      const its = from[type];
      return typeof its === 'object' && 'without' in its;
    });
    const isNeverSaved = types.length === calculated.length && savedWithoutSteps.length === 0;
    if (isNeverSaved || kind === 'reaction') return []; // which only events have
    return [
      Object.assign(
        one,
        { kind, types, calculated, savedWithoutSteps, from, ...(clearOnFork && { clearOnFork }) },
        choices === 'any' && { choices },
        choices === 'added' && { grows: true as const },
      ),
    ];
  },
);
