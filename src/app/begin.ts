/** Opens the window, once it is known how it has to look. */
import { app, nativeTheme } from 'electron';
import { themeOn } from '#ways/for-app.ts';
import { letAsk } from './asks.ts';
import { isLeft, takeBefore } from './before.ts';
import { Keeper } from './keeping.ts';
import { closeOnceKept, type Given, leaveAtEnd } from './leaving.ts';
import { shownBy } from './shown.ts';
import { isInstalled } from './updater.ts';
import { keepUpdated } from './updating.ts';
import { makeWindow } from './window.ts';

interface Begins {
  readonly home: string;
  /** The folder of the project that somebody wants to see. Without it, the place where they were last. */
  readonly named: string | undefined;
  readonly isHidden: boolean;
  /** Why the installer opens this one again and not a newer one. */
  readonly stopped: string | undefined;
}

/** Hears what somebody gave another one that they started, and with which words they did. */
export type Again = (given: Given, words: readonly string[]) => void;

export async function begin({ home, named, isHidden, stopped }: Begins): Promise<Again> {
  const [theme, before, updates] = await Promise.all([themeOn(home), takeBefore(), isInstalled()]);
  nativeTheme.themeSource = theme;
  const glopper = new Keeper(home);
  const window = makeWindow(home, glopper);
  letAsk(home, window);
  const { show, keep } = shownBy(window, home, glopper);
  const openAgain = leaveAtEnd(glopper, () => Promise.all([keep(), isLeft()]));
  const { close, isGoing } = closeOnceKept(window, glopper, openAgain);
  keepUpdated({ home, window, close, before, stopped, isInstalled: updates });
  app.on('window-all-closed', () => {
    app.quit();
  });
  if (!isHidden) window.show();
  void show(before ? undefined : named); // after an update it goes on where it was
  let quitting: number | undefined;
  return ({ named: other, quits }, words) => {
    if (quits !== undefined) {
      openAgain();
      if (quits !== quitting) app.quit(); // once for each, so whoever keeps it open isn't asked again
      quitting = quits;
      return;
    }
    // The folder in them can be one from where that was started, so the whole path comes last, which counts
    if (isGoing()) openAgain([...words, ...(other === undefined ? [] : ['--project', other])]);
    if (window.isDestroyed()) return;
    if (other !== undefined) void show(other);
    if (window.isMinimized()) window.restore();
    if (!isHidden) window.focus();
  };
}
