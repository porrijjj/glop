/** Asks about the files of a project, and says the answers in the words of the answer sheet. */
import { commentProblems, inOrder, threadsOf } from '#backend/rules/comments.ts';
import { fileProblems } from '#backend/rules/disk.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { refuse } from '#backend/rules/invalid.ts';
import { byCharacter, idsOf } from '#backend/rules/lists.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { Area, Asset } from '#backend/rules/shapes.ts';
import { besideArea, declaredProblems } from '#backend/rules/tags.ts';
import { taskProblems, tasksProblems } from '#backend/rules/tasks.ts';
import { faceOf, teamProblems } from '#backend/rules/team.ts';

export function askTags({ area, tags }: { area: Area; tags: Formats['tags'] }) {
  refuse(declaredProblems(tags, 'project'));
  const { own, notices } = besideArea(area, tags);
  return { tags: idsOf(own.tags), tag_groups: idsOf(own.tag_groups), left_out: own.leftOut, notices };
}

export function askTasks({ tasks_file: tasks }: { tasks_file: Formats['tasks'] }) {
  refuse(tasksProblems(tasks));
  return {};
}

export function askTask({ tasks_file: tasks, task }: { tasks_file: Formats['tasks']; task: Formats['task'] }) {
  refuse(taskProblems(tasks, task));
  return {};
}

export function askTeam({ team }: { team: Formats['team'] }) {
  refuse(teamProblems(team));
  return { faces: Object.fromEntries(team.team.map((user) => [user.id, faceOf(user)])) };
}

export const askComments = ({ comments_of: comments }: { comments_of: Parameters<typeof inOrder>[0] }) => ({
  order: idsOf(inOrder(comments)),
  threads: threadsOf(comments).map(({ comment, resolved, replies }) => ({
    id: comment.id,
    resolved,
    replies: idsOf(replies),
  })),
  problems: commentProblems(comments),
});

type Disk = Readonly<Record<string, { readonly sha256: string; readonly 'line-endings': readonly string[] } | null>>;

export function askFiles({ asset, disk }: { asset: Asset; disk: Disk }) {
  const found = Object.entries(disk).flatMap(([path, file]) =>
    file ? [[path, { sha256: file.sha256, lineEndings: file['line-endings'] }] as const] : [],
  );
  // The sheet names no area, and so takes every report as one about the files as they are
  const revisions = asset.steps.flatMap((step) => (step.report ? [[keyOf(step), step.report.revision] as const] : []));
  return { problems: fileProblems(asset, new Map(revisions), new Map(found)).toSorted(byCharacter) };
}
