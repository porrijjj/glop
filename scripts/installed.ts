/** What a glop knows besides itself, while we work on it. There is one page for each home, so a checkout can have its own beside those of others. */
import { findFileTypes, OWN } from '#backend/extensions/file-types.ts';
import { findExtensions } from '#backend/extensions/installed.ts';
import { home } from './home.ts';

export async function finds() {
  const [types, extensions] = [await findFileTypes(OWN), findExtensions(home)];
  return () => ({ extensions: extensions(), types });
}
