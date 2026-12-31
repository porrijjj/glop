/** What somebody set for Glopper, for every project. */
import { z } from 'zod';
import { saved } from './json.ts';
import type { Keeps } from './keeps.ts';
import { OwnText } from './own-text.ts';

const theme = z.enum(['system', 'light', 'dark']);
export type Theme = z.infer<typeof theme>;
const settings = new OwnText('settings', saved(1, z.strictObject({ theme })));

/** What the system says until somebody chooses one. Nobody has to correct the file to go on. */
export const themeIn = (keeps: Keeps): Promise<Theme> =>
  settings.read(keeps).then(
    (all) => all?.theme ?? 'system',
    () => 'system',
  );

export const setTheme = async (keeps: Keeps, now: Theme): Promise<Theme> =>
  (await settings.change(keeps, () => ({ theme: now }))).theme;
