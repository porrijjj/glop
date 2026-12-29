/** The theme that somebody chose, for what the system draws of the window and for the page in it. */
import { setTimeout as pause } from 'node:timers/promises';
import { nativeTheme } from 'electron';
import { themeOn } from '#ways/for-app.ts';

const OFTEN = 1000;

/** Follows it from now on. The page doesn't have to say it, since a command can change it too. */
export async function keepTheme(home: string): Promise<void> {
  for (;;) {
    await pause(OFTEN, undefined, { ref: false });
    const now = await themeOn(home);
    if (now !== nativeTheme.themeSource) nativeTheme.themeSource = now;
  }
}
