/** What people and agents said about a record. Each reply is an event of its own. */
import type { AssetEvent, TaskEvent } from '#backend/files/events.ts';
import { assetNow } from '#backend/files/now.ts';
import type { Placed, SavedAsset } from '#backend/files/read.ts';
import { addressOf, asFile, handedIn } from '#backend/rules/files.ts';
import type { Happening } from './event.ts';

export type Commented = Placed<Extract<AssetEvent | TaskEvent, { what: 'commented' }>>;

/** What an asset calls its files now, by their path. Only those it gave a name. */
export const fileNames = (saved: SavedAsset): ReadonlyMap<string, string> =>
  new Map(
    assetNow(saved)
      .steps.flatMap((step) => (step.live ?? []).map(asFile).concat(handedIn(step)))
      .flatMap((file) => (file.name === undefined ? [] : [[addressOf(file), file.name]])),
  );

function wordFor({ answers, resolved }: Commented): string {
  if (answers === undefined) return 'Comment';
  if (resolved === undefined) return 'Reply';
  return resolved ? 'Resolved comment' : 'Reopened comment';
}

/**
 * `then` is where the record stood, or the step with the file it is about. `step` is the name of that, and `name` the one of the
 * file.
 */
export function commentHappening(
  event: Commented,
  step: string | undefined,
  then: Pick<Happening, 'status' | 'workflow'>,
  name?: string,
): Happening {
  const { id, at, order, who, text, files, answers, resolved, file } = event;
  return {
    id,
    at,
    order,
    kind: 'comment',
    says: step === undefined ? wordFor(event) : `${wordFor(event)} on ${step}`,
    ...(who && { who }),
    text,
    files,
    ...then,
    comment: {
      id,
      ...(answers !== undefined && { answers }),
      ...(resolved !== undefined && { resolved }),
      ...(file && { file: { ...file, ...(name !== undefined && { name }) } }),
    },
  };
}
