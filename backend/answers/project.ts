/** Asks about the files of a project, and says the answers in the words of the answer sheet. */
import { commentProblems, threadsOf } from '#backend/rules/comments.ts';
import { fileProblems } from '#backend/rules/disk.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { refuse } from '#backend/rules/invalid.ts';
import { byCharacter, idsOf } from '#backend/rules/lists.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { besideExtension, declaredProblems } from '#backend/rules/tags.ts';
import { oldValueProblems, taskProblems, tasksProblems } from '#backend/rules/tasks.ts';
import { faceOf, teamProblems } from '#backend/rules/team.ts';
import { extensionOf, type OldArea } from './old-areas.ts';

type OldComment = Formats['comment'] & { readonly id: string };

export function askTags({ area, tags }: { area: OldArea; tags: Formats['tags'] }) {
  refuse(declaredProblems(tags, 'project'));
  const { own, notices } = besideExtension(extensionOf(area), tags);
  return { tags: idsOf(own.tags), tag_groups: idsOf(own.tag_groups), left_out: own.leftOut, notices };
}

export function askTasks({ tasks_file: tasks }: { tasks_file: Formats['tasks'] }) {
  refuse(tasksProblems(tasks));
  return {};
}

export function askTask({ tasks_file: tasks, task }: { tasks_file: Formats['tasks']; task: Formats['task'] }) {
  // A wrong value is only a problem of the task now, and the old version refused the whole task for it
  refuse([...taskProblems(tasks, task), ...oldValueProblems(tasks, task)]);
  return {};
}

export function askTeam({ team }: { team: Formats['team'] }) {
  refuse(teamProblems(team));
  return { faces: Object.fromEntries(team.team.map((user) => [user.id, faceOf(user)])) };
}

/** Oldest first. Two of the same moment are in the order of their IDs. */
const inOrder = (comments: readonly OldComment[]) =>
  comments.toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at) || byCharacter(a.id, b.id));

export function askComments({ comments_of: all }: { comments_of: readonly OldComment[] }) {
  const comments = inOrder(all);
  return {
    order: idsOf(comments),
    threads: threadsOf(comments).map(({ comment, resolved, replies }) => ({
      id: comment.id,
      resolved,
      replies: idsOf(replies),
    })),
    problems: commentProblems(comments),
  };
}

type Asset = Parameters<typeof fileProblems>[0];
type Disk = Readonly<Record<string, { readonly sha256: string; readonly 'line-endings': readonly string[] } | null>>;

export function askFiles({ asset, disk }: { asset: Asset; disk: Disk }) {
  const found = Object.entries(disk).flatMap(([path, file]) =>
    file ? [[path, { sha256: file.sha256, lineEndings: file['line-endings'] }] as const] : [],
  );
  // The sheet names no area, and so takes every report as one about the files as they are
  const revisions = asset.steps.flatMap((step) => (step.report ? [[keyOf(step), step.report.revision] as const] : []));
  return { problems: fileProblems(asset, new Map(revisions), new Map(found)).toSorted(byCharacter) };
}
