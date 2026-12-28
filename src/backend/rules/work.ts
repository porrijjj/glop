/**
 * Work is every record with a status category. types.json says which types have one, and everything else follows from that:
 * work has dates, a place under what it belongs to, and a share in the progress of that.
 */
import { hasComments } from './comments.ts';
import { definitions } from './definitions.ts';

const counted = definitions.properties.find(({ id }) => id === 'status-category')?.types ?? {};

/** The types of record that are work, in order. */
export const workTypes: readonly string[] = definitions.types.map(({ id }) => id).filter((id) => id in counted);

export const isWork = (type: string): boolean => type in counted;

const staged: ReadonlySet<string> = new Set(definitions.types.filter(({ stages }) => stages).map(({ id }) => id));

/** Whether the rules about steps say where a record of this type stands. Somebody moves any other by hand. */
export const hasStages = (type: string): boolean => staged.has(type);
/** The types of work with stages, and those that somebody moves by hand. */
export const stagedTypes: readonly string[] = workTypes.filter(hasStages);
export const movedTypes: readonly string[] = workTypes.filter((type) => !hasStages(type));

/** Whether a record of this type can have any of these. */
export const hasAny = (what: 'steps' | 'comments', type: string): boolean =>
  what === 'steps' ? hasStages(type) : hasComments(type);
