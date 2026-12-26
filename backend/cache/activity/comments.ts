/** What people and agents said about a record. Each reply is an event of its own. */
import type { AssetEvent, TaskEvent } from '#backend/files/events.ts';
import type { Placed } from '#backend/files/read.ts';
import { addressOf, asFile, handedIn } from '#backend/rules/files.ts';
import type { Asset } from '#backend/rules/shapes.ts';
import type { Happening } from './event.ts';

export type Commented = Placed<Extract<AssetEvent | TaskEvent, { what: 'commented' }>>;

/** What an asset calls its files now, by their path. Only those it gave a name. */
export const fileNames = ({ steps }: Asset): ReadonlyMap<string, string> =>
  new Map(
    steps
      .flatMap((step) => (step.live ?? []).map(asFile).concat(handedIn(step)))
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
  const { id, at, order, who, text, files, answers, resolved, file, edited, deleted } = event;
  const about = step === undefined ? '' : ` on ${step}`;
  // Whoever resolved a comment still did, also when what they wrote with it is gone
  const since = deleted && resolved === undefined ? ', now deleted' : '';
  return {
    id,
    at,
    order,
    kind: 'comment',
    says: `${wordFor(event)}${about}${since}`,
    ...(who && { who }),
    text,
    files,
    ...then,
    comment: {
      id,
      ...(answers !== undefined && { answers }),
      ...(resolved !== undefined && { resolved }),
      ...(edited && { edited }),
      ...(deleted && { deleted }),
      ...(file && { file: { ...file, ...(name !== undefined && { name }) } }),
    },
  };
}
