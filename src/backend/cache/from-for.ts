/** Gathers what the records are made from that somebody takes in. */
import type { Shared } from '#backend/files/read.ts';
import { type From, typesFor } from './from.ts';
import type { Around } from './how.ts';
import { othersTaken } from './others.ts';
import type { Its } from './records.ts';
import { setupOf, type WholeSetup } from './setup.ts';

interface Of extends Pick<From, 'texts' | 'media'>, Its {}

export function fromFor(
  { db, installed }: Pick<Around, 'db' | 'installed'>,
  shared: Shared,
  { texts, media, ...its }: Of,
): From & { readonly setup: WholeSetup } {
  const setup = setupOf(shared, installed);
  const others = othersTaken(db, { texts, media }, its);
  return { texts, media, setup, types: typesFor(installed, setup), others };
}
