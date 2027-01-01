/** The lists of records that Glopper has itself. */
import { ALL_WORK } from './work.ts';

const OWN: ReadonlySet<string> = new Set([
  ALL_WORK,
  'tasks',
  'assets',
  'team',
  'guides',
  'tools',
  'validations',
  'activity',
  'records',
]);

/** Whether Glopper has a list with this name. Any other name is the ID of an extension, for the records of the types it brings itself. */
export const isOwnList = (name: string): boolean => OWN.has(name);
