/** What is wrong with the lists of a project. People write them by hand, so each mistake is said in one sentence, with its file. */
import { PROPERTIES, STATUSES, TAGS } from '#backend/files/places.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { duplicates } from '#backend/rules/lists.ts';
import { tasksProblems } from '#backend/rules/tasks.ts';

export const inFile = (place: string, all: readonly string[]): string[] => all.map((why) => `${place}: ${why}`);

/** Of the lists for tasks, and with the notices about tags of the project that an extension already has. */
export const listProblems = (tasks: Formats['tasks'], ofTags: readonly string[]): string[] => [
  ...inFile(STATUSES, duplicates(tasks.statuses, 'status')),
  ...inFile(PROPERTIES, tasksProblems({ ...tasks, statuses: [] })),
  ...inFile(TAGS, ofTags),
];
