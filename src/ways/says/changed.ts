import { isSelf } from '#backend/calls/changes/who-adds.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { commentLines } from './comment.ts';
import { rowLine } from './row.ts';
import { usedLines } from './step-names.ts';
import { Words } from './words.ts';

/** From so many words on a shorter text is easier to start from. */
const LONG = 120;

/** Only advice. Nothing is ever refused for being long. */
function adviceOn(text: string | null | undefined): string[] {
  const many = text?.split(/\s+/u).length ?? 0;
  return many > LONG ? [`That is ${many} words. Aim for around 80 words to keep it concise.`] : [];
}

type Changed = Given<(typeof calls.set)['gives']>;

const WORK = {
  'to-do': 'none of its work has started',
  'in-progress': 'its work is in progress',
  done: 'all of its work is completed',
} as const;

/** Only a remark, and the same after every change. */
export const mismatchText = (
  { mismatches = [] }: Pick<Changed, 'mismatches'>,
  project: Around['project'],
): string[] => {
  const words = new Words(project, {});
  return mismatches.map(
    ({ id, type, name, status, work }) =>
      `${words.type(type)} ${name} (${id}) is ${words.choice('status', status)}, but ${WORK[work]}.`,
  );
};

/** The record as it is now. */
export const recordText = ({ row, names }: Changed, { project }: Around): string[] => [
  rowLine(row, new Words(project, names)),
];
/** What it uses and still has to make, and what it begins with besides, one line for each kind of thing. */
export const forkText = (
  changed: Given<(typeof calls.fork)['gives']>,
  around: Around,
  { description }: { readonly description?: string | null | undefined },
): string[] => {
  const { row, names, workflow, taken } = changed;
  const words = new Words(around.project, names);
  const { from = '', properties = [], stages = [], parts = [] } = taken ?? {};
  const lines = [
    ...properties.map((id) => `  ${words.property(id)?.name ?? id}: ${words.value(id, row.properties[id] ?? '')}`),
    ...(stages.length > 0 ? [`  Planned stages: ${stages.map((id) => words.choice('stage', id)).join(', ')}`] : []),
    ...(parts.length > 0 ? [`  Parts: ${parts.join(', ')}`] : []),
  ];
  return [
    ...describedText(changed, around, { description }),
    ...(workflow ? usedLines({ workflow, words }) : []),
    ...(lines.length > 0 ? [`Carried over from ${from}:`, ...lines] : []),
  ];
};

export const describedText = (
  changed: Changed,
  around: Around,
  { description }: { readonly description?: string | null | undefined },
): string[] => [...recordText(changed, around), ...adviceOn(description)];

/** A new record, and for an agent that added itself what it does first. */
export const addedText = (
  changed: Changed,
  around: Around,
  { description, by, userType }: Pick<Taken<typeof calls.add>, 'description' | 'by' | 'userType'>,
): string[] => {
  const { name } = changed.row;
  const called = /^[\p{L}\p{N}_-]+$/u.test(name) ? name : `"${name}"`;
  return [
    ...describedText(changed, around, { description }),
    ...(userType === 'agent' && isSelf(name, by) ? [`Added ${name}. Run glopper guide --by ${called} to start`] : []),
  ];
};

/** What somebody else can take over now, with whoever they managed. */
export const archivedText = (
  { row, work, reports, names }: Given<(typeof calls.archiveUser)['gives']>,
  { project }: Around,
): string[] => {
  const words = new Words(project, names);
  const list = (title: string, rows: readonly (typeof row)[]) =>
    rows.length > 0 ? [title, ...rows.map((one) => `  ${rowLine(one, words)}`)] : [];
  const manager = reports[0]?.properties['manager'];
  return [
    `Archived ${row.name}. Run glopper restore-user ${row.id} to bring them back`,
    ...list('No longer assigned to them:', work),
    ...list(
      manager === undefined ? 'Now without a manager:' : `Now managed by ${words.value('manager', manager)}:`,
      reports,
    ),
  ];
};

/** What was wrong and isn't saved again, one line each. */
export const leftOutText = ({ leftOut }: Pick<Given<(typeof calls.newId)['gives']>, 'leftOut'>): string[] =>
  leftOut.map(({ file, why }) => `Skipped${file === undefined ? '' : ` for ${file}`}: ${why}`);
/** A record that begins with what another one has. */
export const secondText = (changed: Given<(typeof calls.newId)['gives']>, around: Around): string[] => [
  ...recordText(changed, around),
  ...leftOutText(changed),
];

/** For whoever wanted something that was so already. */
const SO_ALREADY = 'Nothing changed: it was already like this.';

/** The comment as it is now, with its replies. */
export const commentText = (
  { comment }: Pick<Given<(typeof calls.comment)['gives']>, 'comment'>,
  { project }: Around,
  { text }: { readonly text?: string | undefined },
): string[] => [...commentLines(comment, new Words(project, {})), ...adviceOn(text)];

/** The same for one that is new. Nobody else has what the project builds, unless it is in Git. */
export const saidText = (
  { comment, said }: Given<(typeof calls.comment)['gives']>,
  around: Around,
  asked: { readonly text?: string | undefined },
): string[] => {
  const files = [comment, ...comment.replies].find(({ id }) => id === said)?.files ?? [];
  return [
    ...commentText({ comment }, around, asked),
    ...files
      .filter(({ starts = false }) => starts)
      .map(({ path }) => `${path} was not copied. Anyone who does not have it there cannot start it`),
  ];
};

export const settledText = (
  settled: Given<(typeof calls.resolve)['gives']>,
  around: Around,
  said: { readonly text?: string | undefined } = {},
): string[] => [...commentText(settled, around, said), ...(settled.isNew ? [] : [SO_ALREADY])];
