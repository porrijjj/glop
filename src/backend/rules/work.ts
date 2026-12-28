/**
 * Work is every record with a status category. types.json says which types have one, and everything else follows from that:
 * work has dates, a place under what it belongs to, and a share in the progress of that.
 */
import { hasComments } from './comments.ts';
import { canDo, definitions, saysFor } from './definitions.ts';
import { isWhole } from './whole-ids.ts';

const counted = definitions.properties.find(({ id }) => id === 'status-category')?.types ?? {};

/** The types of record that are work and that Glopper has itself, in order. Every type that an extension brings is work too. */
export const workTypes: readonly string[] = definitions.types.map(({ id }) => id).filter((id) => id in counted);

export const isWork = (type: string): boolean => saysFor(counted, type) !== undefined;

/** Whether the rules about steps say where a record of this type stands. Somebody moves any other by hand. */
export const hasStages = (type: string): boolean => canDo(type)?.stages === true;
/** Whether its files are in a folder of the project. What another type of record hands in lies with everything about it. */
export const hasFolder = (type: string): boolean => hasStages(type) && !isWhole(type);
/** Those of Glopper with stages, and those that somebody moves by hand. */
export const stagedTypes: readonly string[] = workTypes.filter(hasStages);
export const movedTypes: readonly string[] = workTypes.filter((type) => !hasStages(type));

/** Whether a record of this type can have any of these. */
export const hasAny = (what: 'steps' | 'comments', type: string): boolean =>
  what === 'steps' ? hasStages(type) : hasComments(type);
