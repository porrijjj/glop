/** A terminal for tests, where nobody types more, nothing starts and nothing comes from the internet. */
import { extensionsIn } from '#backend/calls/installed.ts';
import { EXTENSION, OURS, put } from '#backend/calls/sample.ts';
import type { Terminal } from './terminal.ts';

const nothing = () => Promise.reject(new Error('This test said nothing about that'));

/** A test says where it is, and puts what it needs in the place of the rest. */
export const TERMINAL: Omit<Terminal, 'folder' | 'home'> = {
  env: {},
  input: () => '',
  tell: () => {},
  onceSaid: (work) => {
    work();
  },
  get: nothing,
  run: nothing,
  watch: nothing,
  untilClosing: () => new AbortController().signal,
  programs: { page: '', start: () => Promise.resolve(), browse: () => Promise.resolve(false) },
  onboarding: '',
  own: OURS,
};

/** Puts an extension in this folder that comes with Glopper, with a guide for everybody and one more. */
export function putBasics(folder: string): Terminal['own'] {
  const { format, version, about, needs } = EXTENSION;
  const guides = [
    { id: 'first', name: 'Work here', about: 'Before all else.', file: 'first.md', for_everyone: true },
    { id: 'tidy', name: 'Tidy up', about: 'When you are done.', file: 'tidy.md' },
  ];
  put(
    folder,
    'basics/extension.json',
    JSON.stringify({ format, version, about, needs, id: 'basics', name: 'Basics', guides }),
  );
  put(folder, 'basics/first.md', 'Start here.');
  put(folder, 'basics/tidy.md', 'Sweep.');
  return [...OURS, ...extensionsIn(folder)];
}
