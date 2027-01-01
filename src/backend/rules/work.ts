/**
 * Work is every record with a status category. Only extensions bring types of work, and types.json says under one word what all
 * of them have: dates, a place under what it belongs to, and a share in the progress of that.
 */
import { hasComments } from './comments.ts';
import { ALL_WORK, calledHere, canDo } from './definitions.ts';

export const isWork = (type: string): boolean => calledHere(type) === ALL_WORK;

/** Whether a record of this type can have any of these. */
export const hasAny = (what: 'steps' | 'comments', type: string): boolean =>
  what === 'steps' ? canDo(type)?.stages === true : hasComments(type);
