import { createHash } from 'node:crypto';

/** What says whether two contents are the same. */
export const hashOf = (content: string | Uint8Array): string => createHash('sha256').update(content).digest('hex');
