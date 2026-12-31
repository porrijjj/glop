/** Says what keeps the settings, the drafts and the unsent files of somebody. Everybody gets it from here, so only this knows what there is to choose from. */
import type { Keeps } from '#backend/files/keeps.ts';
import { keepsOn } from './disk/keeps.ts';

/** `home` is the folder of whoever uses this computer. */
export const keepsFor = (home: string): Keeps => keepsOn(home);
