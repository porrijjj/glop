/** Lets somebody choose a folder for the page. The page itself never reaches further than what was chosen here. */
import { dirname } from 'node:path';
import { type BrowserWindow, dialog, ipcMain } from 'electron';
import { knownOn, servingOn } from '#backend/calls/at-home.ts';
import { tell } from '#ways/tell.ts';
import { CHOOSE } from './bridge.ts';
import { isOurs } from './ours.ts';

export function letChoose(home: string, window: BrowserWindow): void {
  let last: string | undefined;
  ipcMain.handle(CHOOSE, async ({ senderFrame: frame }) => {
    if (frame === null || frame.parent !== null || !isOurs(home, frame.origin)) return null;
    const beside = last ?? knownOn(home)[0]?.folder; // projects mostly lie side by side
    const { filePaths } = await dialog.showOpenDialog(window, {
      properties: ['openDirectory', 'createDirectory'],
      ...(beside !== undefined && { defaultPath: dirname(beside) }),
    });
    const [folder] = filePaths;
    if (folder === undefined) return null;
    last = folder;
    const told = await tell(servingOn(home), 'choose', { folder });
    if (told?.id === undefined) throw new Error('glop is not running. Reload the window or reopen the app.');
    return { id: told.id, folder };
  });
}
