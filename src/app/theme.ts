/** The theme that somebody chose, for what the system draws of the window and for the page in it. */
import { nativeTheme } from 'electron';
import { settingsChanged, themeOn } from '#backend/calls/at-home.ts';

const OFTEN = 1000;

/** Follows it from now on. The page doesn't have to say it, since a command can change it too. */
export function keepTheme(home: string): void {
  let last = settingsChanged(home);
  nativeTheme.themeSource = themeOn(home);
  setInterval(() => {
    const now = settingsChanged(home);
    if (now === last) return;
    last = now;
    nativeTheme.themeSource = themeOn(home);
  }, OFTEN).unref();
}
