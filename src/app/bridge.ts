import type { App } from '#calls/app.ts';

/** What the page asks the window with. */
export const CHOOSE = 'choose-folder';
export const SHOW = 'show-in-folder';
export const START = 'start-program';
export const CHOOSE_PROGRAM = 'choose-program';
/** What the page asks for, and what it is told whenever that changes: whether there is an update. */
export const UPDATE = 'update';
/** What the page asks for when somebody wants to know that right now. */
export const LOOK = 'look-for-update';
export const RESTART = 'restart-to-update';
export const STOP_WAITING = 'stop-waiting';
/** Which extensions it still has to update after that. */
export const UNFINISHED = 'unfinished';
/** What the page says when it doesn't want to go. */
export const UNKEPT = 'unkept';
/** What the page says when its zoom may have changed. */
export const ZOOMED = 'zoomed';

/** What came of choosing a folder. It says itself why it can't, since Electron puts words of its own before an error. */
export type Answer = Awaited<ReturnType<App['chooseFolder']>> | { readonly why: string };
