/** What the page can ask the window for. Only the page of Glopper itself may, and nothing that is shown in it. */
import { resolve } from 'node:path';
import { type BrowserWindow, ipcMain, shell } from 'electron';
import { servedOn, tell } from '#ways/for-app.ts';
import { CHOOSE, CHOOSE_PROGRAM, SHOW, START } from './bridge.ts';
import { choosing } from './choose.ts';
import { isPage } from './ours.ts';
import { starting } from './starting.ts';

export function letAsk(home: string, window: BrowserWindow): void {
  const answer = (channel: string, does: (...asked: readonly unknown[]) => Promise<unknown>) => {
    ipcMain.handle(channel, async ({ senderFrame: frame }, ...asked: readonly unknown[]) =>
      (await isPage(home, frame)) ? does(...asked) : null,
    );
  };
  answer(CHOOSE, choosing(home, window));
  const { start, choose } = starting(home, window);
  answer(START, start);
  answer(CHOOSE_PROGRAM, choose);
  // Glopper finds the file, so the page only ever names an address that it has
  answer(SHOW, async (at) => {
    const serving = await servedOn(home);
    const told = serving && typeof at === 'string' ? await tell(serving, 'find', { at }) : undefined;
    if (told?.file !== undefined) shell.showItemInFolder(resolve(told.file));
  });
}
