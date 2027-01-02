/** What the app has to start the programs of files. What starts is found there, and the page only names the file. */
import type { App, Starting } from '#calls/app.ts';

export type { Startable, Starting } from '#calls/app.ts';
/** What somebody has to say before a program starts. */
export type Question = Extract<Starting, { is: 'asks' | 'unknown' }>;
export type Starter = Required<Pick<App, 'start' | 'chooseProgram'>>;

/** None in a browser and wherever else Glopper can't start anything. It never changes. */
export function starter(): Starter | undefined {
  const { start, chooseProgram } = window.glopper ?? {};
  return start && chooseProgram && { start, chooseProgram };
}
