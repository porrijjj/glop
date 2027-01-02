/**
 * All that the app has of Glopper itself. The window stands still for as long as its process waits for anything, so whatever
 * touches the disk here gives a promise, and only that may be here.
 */
export {
  askNoMore,
  type Chosen,
  chooseProgram,
  isScript,
  outsideAside,
  programOn,
  spawn,
  themeOn,
  servedOn,
  type Serving,
  VERSION,
} from '#backend/calls/at-home.ts';
export { refusalIn } from '#backend/calls/refusal.ts';
export { addressFor, onceStarted, startServing } from './open.ts';
export { tell } from './tell.ts';
