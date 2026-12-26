/** How an extension says what to start. */
import { z } from 'zod';
import { path, text } from './pieces.ts';

/** A file or folder of the extension. A tool runs where somebody is, so nothing else could tell those apart. */
export const OWN_FILE = /^\.\//u;

const named = text.refine((one) => {
  const own = one.replace(OWN_FILE, '');
  return own === one || own === '' || path.safeParse(own).success;
}, 'use a relative path inside the extension folder starting with ./');

/** The program and what it is given. It is a name from `programs` or a file of the extension, never one that happens to be there. */
export const command = z.array(named).min(1);
