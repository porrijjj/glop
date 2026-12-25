/** What can be said about the tasks of a project from one file alone. Whether what a task names is there is in nesting.ts. */
import { asFile } from './files.ts';
import type { Formats } from './formats.ts';
import { infoProblems } from './info.ts';
import { duplicates } from './lists.ts';
import { fits, propertyProblems, quoted, taskProperties } from './properties.ts';

/** What a file says about who did something. Each is an option of the glop command, as every property of a task is. */
const WHO = new Set(['by', 'info']);

/** What is wrong with what tasks.json says for all tasks of a project. */
export const tasksProblems = ({ statuses, properties = [] }: Formats['tasks']): string[] => [
  ...duplicates(statuses, 'status'),
  ...propertyProblems(properties),
  ...properties
    .filter(({ id }) => taskProperties.has(id))
    .map(({ id, name }) => `Property ${name}: reserved name (every task already has ${id})`),
  ...properties
    .filter(({ id }) => WHO.has(id))
    .map(
      ({ id, name }) =>
        `Property ${name} needs another name, because the glop command already uses ${id} to say who did something`,
    ),
];

export function taskProblems({ statuses, properties = [] }: Formats['tasks'], task: Formats['task']): string[] {
  return [
    ...(statuses.some((status) => status.id === task.status)
      ? []
      : [`statuses.json has no status with ID ${task.status}`]),
    ...Object.entries(task.properties ?? {}).flatMap(([id, value]) => {
      const property = properties.find((one) => one.id === id);
      if (!property) return `properties.json has no property with ID ${id}`;
      return fits(property, value) ? [] : `${property.name}: ${quoted(value)} is not a valid ${property.kind} value`;
    }),
    ...infoProblems(
      (task.files ?? []).map((file) => ({ place: task.name, file: asFile(file) })),
      { kind: 'task', definedBy: 'a task', properties: [] },
    ),
  ];
}
