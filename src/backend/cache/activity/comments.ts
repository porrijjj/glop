/** What people and agents said about a record. Each reply is an event of its own. */
import type { AssetEvent, TaskEvent } from '#backend/files/events.ts';
import { commentsOf } from '#backend/files/now.ts';
import type { Placed, SavedAsset, SavedTask } from '#backend/files/read.ts';
import { type Response, threadsOf } from '#backend/rules/comments.ts';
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

/** Whether somebody has answered each comment or reply that still asks for it, by its ID. */
export const responsesIn = (saved: SavedAsset | SavedTask): ReadonlyMap<string, Response> =>
  new Map(threadsOf(commentsOf(saved)).flatMap(({ asked }) => (asked ? [[asked.id, asked.response]] : [])));

function wordFor({ answers, resolved }: Commented): string {
  if (answers === undefined) return 'Comment';
  if (resolved === undefined) return 'Reply';
  return resolved ? 'Resolved comment' : 'Reopened comment';
}

/**
 * `then` is where the record stood, or the step with the file it is about, and whether somebody has answered. `step` is the
 * name of that step, and `name` the one of the file.
 */
export function commentHappening(
  event: Commented,
  step: string | undefined,
  then: Pick<Happening, 'status' | 'workflow' | 'response'>,
  name?: string,
): Happening {
  const { id, at, order, who, text, files, answers, resolved, file, edited, deleted, buttons } = event;
  const about = step === undefined ? '' : ` on ${step}`;
  // Whoever resolved a comment still did, also when what they wrote with it is gone
  const since = deleted && resolved === undefined ? ' (deleted)' : '';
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
      ...(buttons && { buttons }),
      ...(file && { file: { ...file, ...(name !== undefined && { name }) } }),
    },
  };
}
