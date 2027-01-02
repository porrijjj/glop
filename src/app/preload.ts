/** All that the page gets from the window. It runs before the page, and the page can't change it. */
import { contextBridge, ipcRenderer } from 'electron';
import type { App, Update } from '#calls/app.ts';
import {
  type Answer,
  CHOOSE,
  CHOOSE_PROGRAM,
  LOOK,
  RESTART,
  SHOW,
  START,
  STOP_WAITING,
  UNFINISHED,
  UNKEPT,
  UPDATE,
  ZOOMED,
} from './bridge.ts';

/** Only what somebody just did can lead to these, and no code in the page can make that up. */
const ifPressed =
  <Given extends unknown[], Of>(does: (...given: Given) => Promise<Of>) =>
  (...given: Given): Promise<Of | null> =>
    navigator.userActivation.isActive ? does(...given) : Promise.resolve(null);

contextBridge.exposeInMainWorld('glopper', {
  chooseFolder: () =>
    ipcRenderer.invoke(CHOOSE).then((answer: Answer) => {
      if (answer !== null && 'why' in answer) throw new Error(answer.why);
      return answer;
    }),
  showInFolder: (url) => ipcRenderer.invoke(SHOW, url),
  ...(process.platform === 'win32' &&
    ({
      start: ifPressed((file, answer) => ipcRenderer.invoke(START, file, answer)),
      chooseProgram: ifPressed((file) => ipcRenderer.invoke(CHOOSE_PROGRAM, file)),
    } satisfies Pick<App, 'start' | 'chooseProgram'>)),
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
