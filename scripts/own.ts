/** The extensions that come with glopper, while we work on them. */
import { join } from 'node:path';
import { extensionsIn } from '#backend/extensions/file-types.ts';

export const OWN = join(import.meta.dirname, '../extensions');
export const own = extensionsIn(OWN);
