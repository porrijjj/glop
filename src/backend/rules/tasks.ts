/** What can be said about the tasks of a project from one file alone. Whether what a task names is there is in nesting.ts. */
import { asFile } from './files.ts';
import type { Category } from './category.ts';
import { infoProblems } from './info.ts';
import type { Named } from './lists.ts';
import type { Files } from './shapes.ts';

/** A status that a project has for its epics and tasks. */
export interface Status extends Named {
  readonly category: Category;
  readonly hollow?: true;
}

/** An epic or a task. */
export interface Task {
  readonly type: 'epic' | 'task';
  readonly name: string;
  readonly about?: string;
  readonly status: string;
  readonly requested_by: string;
  readonly assignee?: string;
  readonly branch?: string;
  readonly pull_request?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
  readonly epic?: string;
  readonly mentions?: readonly string[];
  readonly files?: Files;
}

interface Statuses {
  readonly statuses: readonly Status[];
  readonly whyNoStatus?: string | undefined;
}

/** What nobody can use a task with. `whyNoStatus` is set while nobody can read which statuses there are. */
export const taskProblems = ({ statuses, whyNoStatus }: Statuses, task: Task): string[] => [
  ...(statuses.some((status) => status.id === task.status)
    ? []
    : [whyNoStatus ?? `statuses.json has no status with ID ${task.status}`]),
  ...infoProblems(
    (task.files ?? []).map((file) => ({ place: task.name, file: asFile(file) })),
    { kind: 'task', definedBy: 'a task', properties: [] },
  ),
];
