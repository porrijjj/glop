/** What the definition of one property comes to. */
import { extensionOf } from '#backend/rules/whole-ids.ts';
import type { Calculation } from './calculation.ts';
import { type Defining, isDefined } from './defining.ts';
import type { Known } from './known-properties.ts';
import { refuse } from './wrong.ts';

export interface Defined {
  readonly calculations: readonly Calculation[];
  /** The other property that all its values are from, with its choices. */
  readonly copies?: string;
  /** What events take from the record they happened to. */
  readonly ofRecord?: string;
}

/** The other property that has its choices. */
function copiedBy({ hasChoices, kind, types }: Known, taken: ReadonlySet<string>): string | undefined {
  const [copies, ...others] = kind === 'choice' ? taken : [];
  if (copies !== undefined && hasChoices)
    refuse(
      Object.values(types).includes('saved')
        ? 'has its own choices, so it can only take values from itself'
        : 'gets its choices from the property it takes values from, so remove choices',
    );
  if (others.length > 0) refuse('takes values from several properties, but its choices can only come from one');
  return copies;
}

/** Fails for one that nobody can calculate. `addedAs` is the ID that somebody gave it, and Glopper's own have none. */
export function define(defining: Defining, of: Known, addedAs?: string): Defined {
  const owner = addedAs === undefined ? undefined : extensionOf(addedAs);
  const calculations: Calculation[] = [];
  const taken = new Set<string>();
  let ofRecord: string | undefined;
  for (const [type, from] of Object.entries(of.types)) {
    if (!isDefined(from)) continue;
    if (type === 'event') {
      ofRecord = defining.ofRecord(of, from, owner).id;
      taken.add(ofRecord);
    } else calculations.push(defining.calculation(of, type, from, owner, ({ id }) => taken.add(id)));
  }
  taken.delete(of.id);
  const copies = copiedBy(of, taken);
  return { calculations, ...(copies !== undefined && { copies }), ...(ofRecord !== undefined && { ofRecord }) };
}
