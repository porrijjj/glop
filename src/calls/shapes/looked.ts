/** What somebody says about files that they looked at. */
import { z } from 'zod';
import type { path } from './ids.ts';

/** `file` is what can be named as evidence. */
export const looked = (file: typeof path) => ({
  revision: z
    .string()
    .regex(/^[0-9a-f]{8,64}$/iu, 'use the revision from glopper show, or its first 8 hex characters')
    .describe('Revision inspected, as glopper show prints it, or its first 8 characters'),
  evidence: z
    .array(file)
    .min(1, 'provide at least one file or omit this option')
    .optional()
    .describe('Evidence files (files outside the record’s folder are copied into its evidence/ folder)'),
});
