import type { App } from '#calls/app.ts';

/** What the page asks the window with. */
export const CHOOSE = 'choose-folder';
/** What the page says when its zoom may have changed. */
export const ZOOMED = 'zoomed';

/** What the window answers. It says itself why it can't, since Electron puts words of its own before an error. */
export type Answer = Awaited<ReturnType<App['chooseFolder']>> | { readonly why: string };
