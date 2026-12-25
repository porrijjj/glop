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

/** `ofValues` is what is wrong with its properties. */
export const taskProblems = (
  { statuses }: Pick<Formats['tasks'], 'statuses'>,
  task: Formats['task'],
  ofValues: readonly string[],
): string[] => [
  ...(statuses.some((status) => status.id === task.status)
    ? []
    : [`statuses.json has no status with ID ${task.status}`]),
  ...ofValues,
  ...infoProblems(
    (task.files ?? []).map((file) => ({ place: task.name, file: asFile(file) })),
    { kind: 'task', definedBy: 'a task', properties: [] },
  ),
];
