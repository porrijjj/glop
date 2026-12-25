/** Converts a comment and the files that something shows. */
import { type AssetEvent, assetEvent, type TaskEvent, taskEvent } from '#backend/files/events.ts';
import { written } from '#backend/files/json.ts';
import { knownSpot } from '#calls/shapes/activity.ts';
import { within } from './careful.ts';
import { eventId, type People } from './names.ts';
import type { OldComment, OldTask } from './old.ts';

type Listed = NonNullable<OldTask['files']>[number];
/** Gives a file of the old project a place among the files of an event, or of the task itself. */
export type Move = (path: string) => string;

type Said = Exclude<Listed, string>;
type Origin = NonNullable<Said['tools']>[number];

/** With `move`, every path in it changes too. */
export function fileFrom(file: Listed, move: Move) {
  const origin = (one: Origin) => ({
    ...one,
    ...(one.path !== undefined && { path: move(one.path) }),
    ...(one.license && {
      license: { ...one.license, ...(one.license.copy !== undefined && { copy: move(one.license.copy) }) },
    }),
  });
  if (typeof file === 'string') return { path: move(file) };
  const { sources, tools, ...rest } = file;
  return {
    ...rest,
    ...('path' in rest && { path: move(rest.path) }),
    ...(sources !== undefined && { sources: sources === 'none' ? sources : sources.map(origin) }),
    ...(tools && { tools: tools.map(origin) }),
  };
}

/** The old version knew every spot, so another one is a mistake in its file. */
const aboutFrom = ({ spot, ...rest }: NonNullable<OldComment['about']>) => ({
  ...rest,
  ...(spot && { spot: knownSpot.parse(spot) }),
});

/** A comment without its time, which is in the name of its file, and without its status, which is worked out. */
function commentFrom(record: string, comment: OldComment, people: People, move: Move) {
  const { format: _, at: _at, id: _id, status: _status, who, files, about, answers, ...rest } = comment;
  return {
    what: 'commented' as const,
    ...(who && { who: people.who(who) }),
    ...rest,
    ...(files && { files: files.map((file) => fileFrom(file, move)) }),
    ...(about && { file: aboutFrom(about) }),
    ...(answers !== undefined && { answers: eventId(record, 'comment', answers) }),
  };
}

const keep: Move = (path) => path; // an asset's own files stay where they are

/** `file` is the one that says it, which is named when it can't be converted. */
export const taskComment = (file: string, record: string, comment: OldComment, people: People, move: () => Move) =>
  within(file, () => {
    const said: TaskEvent = commentFrom(record, comment, people, move());
    written(taskEvent, said);
    return said;
  });

export const assetComment = (file: string, record: string, comment: OldComment, people: People) =>
  within(file, () => {
    const said = commentFrom(record, comment, people, keep) as AssetEvent;
    written(assetEvent, said);
    return said;
  });
