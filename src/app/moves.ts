/** What a browser does besides showing a page: going back and forward, and the menu of a right click. */
import { type BrowserWindow, clipboard, Menu, type MenuItemConstructorOptions } from 'electron';

const separator: MenuItemConstructorOptions = { type: 'separator' };

export function letMove(window: BrowserWindow): void {
  const { webContents: page } = window;
  // The buttons of a mouse. The keys are in the menu
  window.on('app-command', (_, command) => {
    if (command === 'browser-backward') page.navigationHistory.goBack();
    else if (command === 'browser-forward') page.navigationHistory.goForward();
  });
  page.on('context-menu', (_, { editFlags, isEditable, linkURL, selectionText }) => {
    const link: MenuItemConstructorOptions[] =
      linkURL === '' ? [] : [{ label: 'Copy link', click: () => void clipboard.writeText(linkURL) }];
    const copy: MenuItemConstructorOptions = { role: 'copy', enabled: editFlags.canCopy };
    const written = selectionText.trim() === '' ? [] : [copy];
    const text: MenuItemConstructorOptions[] = isEditable
      ? [{ role: 'cut', enabled: editFlags.canCut }, copy, { role: 'paste', enabled: editFlags.canPaste }]
      : written;
    const items = link.length > 0 && text.length > 0 ? [...link, separator, ...text] : [...link, ...text];
    if (items.length > 0) Menu.buildFromTemplate(items).popup({ window });
  });
}
