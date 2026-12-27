/** What can be said about the tasks of a project from one file alone. Whether what a task names is there is in nesting.ts. */
import { asFile } from './files.ts';
import type { Formats } from './formats.ts';
import { infoProblems } from './info.ts';
import { duplicates } from './lists.ts';
import { addedProblems, valueProblems } from './properties.ts';

type Properties = NonNullable<Formats['tasks']['properties']>;

/** Before, a property was for every epic and task, and nobody had to say so. */
const forTasks = (properties: Properties = []) =>
  properties.map((one) => Object.assign({ types: ['epic', 'task'] }, one));

/** What is wrong with what the old tasks.json says for all tasks of a project. */
export const tasksProblems = ({ statuses, properties }: Formats['tasks']): string[] => [
  ...duplicates(statuses, 'status'),
  ...addedProblems(forTasks(properties)),
];

/** The same for the values of a task there. */
export const oldValueProblems = ({ properties }: Formats['tasks'], { type, properties: values }: Formats['task']) =>
  valueProblems(values ?? {}, { type, properties: forTasks(properties), isHere: () => true });

/** What nobody can use a task with. `whyNoStatus` is set while nobody can read which statuses there are. */
export const taskProblems = (
  { statuses, whyNoStatus }: Pick<Formats['tasks'], 'statuses'> & { readonly whyNoStatus?: string | undefined },
  task: Formats['task'],
): string[] => [
  ...(statuses.some((status) => status.id === task.status)
    ? []
    : [whyNoStatus ?? `statuses.json has no status with ID ${task.status}`]),
  ...infoProblems(
    (task.files ?? []).map((file) => ({ place: task.name, file: asFile(file) })),
    { kind: 'task', definedBy: 'a task', properties: [] },
  ),
];
