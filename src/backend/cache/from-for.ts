/** Gathers what the records are made from that somebody takes in. */
import type { Outline } from '#backend/files/look.ts';
import type { Shared } from '#backend/files/read.ts';
import { type From, typesFor } from './from.ts';
import type { Around } from './how.ts';
import { othersTaken } from './others.ts';
import { setupOf, type WholeSetup } from './setup.ts';

interface Of extends Pick<From, 'texts' | 'media'> {
  readonly outlined: Outline;
}

export function fromFor(
  { db, installed }: Pick<Around, 'db' | 'installed'>,
  shared: Shared,
  { texts, media, outlined }: Of,
): From & { readonly setup: WholeSetup } {
  const setup = setupOf(shared, installed);
  const others = othersTaken(db, { texts, media }, outlined);
  return { texts, media, setup, types: typesFor(installed, setup), others };
}
