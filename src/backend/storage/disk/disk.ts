/** The storage that is a folder on this computer. */
import type { Storage } from '#backend/storage/storage.ts';
import { openAll } from './calm.ts';
import { isGitAtWork } from './git.ts';
import { listedAt, openedAt, placesAt, readAt, realAt, withinAt } from './listed.ts';
import { Messages } from './messages.ts';
import { contentsAt, marksAt, namesIn, textsAt } from './reading.ts';
import { leftAt, nowAt } from './some.ts';
import { spotsAt } from './spots.ts';
import { InLine, settledChanges, settleFirst } from './turns.ts';
import { walking } from './walk.ts';

export class Disk implements Storage {
  readonly #root: string;

  constructor(root: string) {
    this.#root = root;
  }

  list: Storage['list'] = (folders = ['']) => walking(this.#root, folders);

  marks: Storage['marks'] = (places) => marksAt(this.#root, places);
  inside: Storage['inside'] = (folders) => namesIn(this.#root, folders);
  contents: Storage['contents'] = (places) => contentsAt(this.#root, places);
  texts: Storage['texts'] = (places) => textsAt(this.#root, places);
  spots: Storage['spots'] = (folders) => spotsAt(this.#root, folders);

  listed: Storage['listed'] = (places) => listedAt(this.#root, places);
  places: Storage['places'] = (places) => placesAt(this.#root, places);
  real: Storage['real'] = (places) => realAt(this.#root, places);
  read: Storage['read'] = (place, onPiece) => readAt(this.#root, place, onPiece);
  open: Storage['open'] = (place) => openedAt(this.#root, place);
  within: Storage['within'] = (folders) => withinAt(this.#root, folders);

  now: Storage['now'] = (names) => nowAt(this.#root, names);
  left: Storage['left'] = (names) => leftAt(this.#root, names);

  line: Storage['line'] = () => new InLine(this.#root);
  settle: Storage['settle'] = () => Promise.try(settleFirst, this.#root);
  changes: Storage['changes'] = () => Promise.try(settledChanges, this.#root);
  isChanging: Storage['isChanging'] = () => Promise.try(isGitAtWork, this.#root);

  listen: Storage['listen'] = async (listener) => {
    if (process.platform === 'win32') await openAll(this.#root);
    return new Messages(this.#root, listener);
  };
}
