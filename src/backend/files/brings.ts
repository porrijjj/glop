/** The files of what a project brings itself. One that brings nothing of a kind has no file for it. */
import { z } from 'zod';
import { ownValidation } from './for-work.ts';
import { guide } from './guide.ts';
import { saved } from './json.ts';

export const guides = saved(1, z.strictObject({ guides: z.array(guide) }));
export const validations = saved(1, z.strictObject({ validations: z.array(ownValidation) }));
