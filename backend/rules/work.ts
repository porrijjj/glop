/**
 * Work is every record with a status category. types.json says which types have one, and everything else follows from that:
 * people comment on work, and it has dates, a place under what it belongs to, and a share in the progress of that.
 */
import { definitions } from './definitions.ts';

const counted = definitions.calculated.find(({ how }) => how === 'status-category')?.for ?? {};

/** The types of record that are work, in order. */
export const workTypes: readonly string[] = definitions.types.map(({ id }) => id).filter((id) => id in counted);

export const isWork = (type: string): boolean => type in counted;
