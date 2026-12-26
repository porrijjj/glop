/** All that the page gets from the window. It runs before the page, and the page can't change it. */
import { contextBridge, ipcRenderer } from 'electron';
import type { App } from '#calls/app.ts';
import { CHOOSE } from './bridge.ts';

contextBridge.exposeInMainWorld('glop', { chooseFolder: () => ipcRenderer.invoke(CHOOSE) } satisfies App);
