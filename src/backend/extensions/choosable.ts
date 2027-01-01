/** What a project has without listing it, and what it can choose on this computer. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import { chosenIn, isInEvery } from '#backend/files/needs.ts';
import { triedExtensions } from './installed.ts';

/** Those that come with Glopper. */
export type Own = readonly InstalledExtension[];

/** `inEvery` is what every project has, and `extensions` is all that one can list. `why` is set when nobody can read what is installed. */
export function choosable(home: string, own: Own) {
  const { extensions, ...rest } = triedExtensions(home);
  return { inEvery: own.filter(isInEvery), extensions: [...chosenIn(own), ...extensions], ...rest };
}
