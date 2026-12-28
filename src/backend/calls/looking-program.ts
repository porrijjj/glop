/**
 * The program of a thread that looks at the files of one project. The built command is a single file, so there it is that
 * whole file, which then does nothing else.
 */
import { lookApart } from './looking-thread.ts';

export const THREAD = import.meta.filename;

lookApart();
