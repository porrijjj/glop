/** All that the page gets from the window. It runs before the page, and the page can't change it. */
import { contextBridge, ipcRenderer } from 'electron';
import type { App, Update } from '#calls/app.ts';
import {
  type Answer,
  CHOOSE,
  LOOK,
  RESTART,
  SHOW,
  STOP_WAITING,
  UNFINISHED,
  UNKEPT,
  UPDATE,
  ZOOMED,
} from './bridge.ts';

contextBridge.exposeInMainWorld('glopper', {
  chooseFolder: () =>
    ipcRenderer.invoke(CHOOSE).then((answer: Answer) => {
      if (answer !== null && 'why' in answer) throw new Error(answer.why);
      return answer;
    }),
  showInFolder: (url) => ipcRenderer.invoke(SHOW, url),
  onUpdate: (hear) => {
    const told = (_: unknown, now: Update | null) => {
      hear(now);
    };
    ipcRenderer.on(UPDATE, told);
    ipcRenderer.send(UPDATE);
    return () => {
      ipcRenderer.off(UPDATE, told);
    };
  },
  lookForUpdate: () => ipcRenderer.invoke(LOOK),
  restartToUpdate: async (first) => {
    // Only what somebody just did can lead here, and no code in the page can make that up
    if (navigator.userActivation.isActive) await ipcRenderer.invoke(RESTART, first === undefined ? [] : await first);
  },
  stopWaiting: () => ipcRenderer.invoke(STOP_WAITING),
  unfinished: () => ipcRenderer.invoke(UNFINISHED),
  unkept: (what) => {
    ipcRenderer.send(UNKEPT, what);
  },
} satisfies App);
addEventListener('resize', () => {
  ipcRenderer.send(ZOOMED);
});
