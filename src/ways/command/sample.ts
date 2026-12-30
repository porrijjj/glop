/** A terminal for tests, where nobody types more, nothing starts and nothing comes from the internet. */
import type { Terminal } from './terminal.ts';

const nothing = () => Promise.reject(new Error('This test said nothing about that'));

/** A test says where it is, and puts what it needs in the place of the rest. */
export const TERMINAL: Omit<Terminal, 'folder' | 'home'> = {
  env: {},
  input: () => '',
  tell: () => {},
  get: nothing,
  run: nothing,
  watch: nothing,
  programs: { page: '', start: () => Promise.resolve(), browse: () => Promise.resolve(false) },
  guides: '',
  own: [],
};
