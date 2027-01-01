/** The extension of Glopper that brings epics and tasks, for the made-up projects of tests. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gloppers } from '#backend/files/drawn.ts';
import { extensionIn } from '#backend/files/extension.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';

export { TASKS as NEEDED } from '#backend/files/sample.ts';

const folder = fileURLToPath(new URL('../../../extensions/tasks', import.meta.url));
export const TASKS = extensionIn('tasks', folder, readFileSync(`${folder}/extension.json`, 'utf8'));

const its = <Of extends { readonly id: string }>(one: Of) => ({
  ...one,
  id: wholeId(TASKS.id, one.id),
  extension: TASKS.id,
});
/** What a project has from it. */
export const OF_TASKS = {
  recordTabs: TASKS.recordTabs.map((one) => ({ ...gloppers, ...its(one) })),
  properties: TASKS.properties.map(its),
};
