/** Lets somebody choose a folder for the page. The page itself never reaches further than what was chosen here. */
import { dirname } from 'node:path';
import { type BrowserWindow, dialog } from 'electron';
import { servedOn, tell } from '#ways/for-app.ts';

/** Nobody waits longer than this for a box that opens at a good place. */
const PATIENCE = 1000;

export function choosing(home: string, window: BrowserWindow) {
  let last: string | undefined;
  return async () => {
    const serving = await servedOn(home);
    // Projects mostly lie side by side
    const beside = last ?? (serving && (await tell(serving, 'choose', {}, PATIENCE)))?.folder;
    const { filePaths } = await dialog.showOpenDialog(window, {
      properties: ['openDirectory', 'createDirectory'],
      ...(beside !== undefined && { defaultPath: dirname(beside) }),
    });
    const [folder] = filePaths;
    if (folder === undefined) return null;
    last = folder;
    const now = await servedOn(home); // it can have started again meanwhile
    const told = now && (await tell(now, 'choose', { folder }));
    if (told?.id === undefined) return { why: 'Connection lost. Reload the window or reopen the app.' };
    return { id: told.id, folder };
  };
}
