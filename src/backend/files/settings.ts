/** What somebody set for Glopper on this computer, for every project on it. */
import { z } from 'zod';
import { AtHome } from './at-home.ts';
import { saved } from './json.ts';

const theme = z.enum(['system', 'light', 'dark']);
export type Theme = z.infer<typeof theme>;
const settings = new AtHome('settings.json', saved(1, z.strictObject({ theme })));

/** What the system says until somebody chooses one. Nobody has to correct the file to go on. */
export const themeOn = (home: string): Theme => settings.tried(home).saved?.theme ?? 'system';

export const setTheme = (home: string, now: Theme): Theme => settings.change(home, () => ({ theme: now })).theme;

/** Another time after each change. */
export const settingsChanged = (home: string): number => settings.changed(home);
