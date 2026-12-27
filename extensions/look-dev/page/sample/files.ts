/** All files in the examples. */
import { DOCUMENTS } from './documents.ts';
import { PICTURES } from './pictures.ts';
import { PLAYED } from './played.ts';

export const FILES = { ...PICTURES, ...PLAYED, ...DOCUMENTS };
