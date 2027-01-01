/** The extensions of Glopper that bring epics, tasks and assets, for the made-up projects of tests. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gloppers } from '#backend/files/drawn.ts';
import { extensionIn } from '#backend/files/extension.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';

export { NEEDED } from '#backend/files/sample.ts';

/** In this order, as `loading.ts` gives them. */
export const OURS = ['assets', 'tasks'].map((id) => {
  const folder = fileURLToPath(new URL(`../../../extensions/${id}`, import.meta.url));
  return extensionIn(id, folder, readFileSync(`${folder}/extension.json`, 'utf8'));
});

const whole =
  (extension: string) =>
  <Of extends { readonly id: string }>(one: Of) => ({ ...one, id: wholeId(extension, one.id), extension });
/** What a project has from them. */
export const OF_OURS = {
  recordTabs: OURS.flatMap(({ id, recordTabs }) =>
    recordTabs.map(whole(id)).map((one) => Object.assign({}, gloppers, one)),
  ),
  properties: OURS.flatMap(({ id, properties }) => properties.map(whole(id))),
};
