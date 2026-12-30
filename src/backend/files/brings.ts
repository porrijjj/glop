/** The files of what a project brings itself. One that brings nothing of a kind has no file for it. */
import { z } from 'zod';
import { ownTool, ownValidation } from './for-work.ts';
import { guide } from './guide.ts';
import { saved } from './json.ts';
import { forTools } from './run.ts';

export const guides = saved(1, z.strictObject({ guides: z.array(guide) }));
export const validations = saved(1, z.strictObject({ validations: z.array(ownValidation) }));
export const tools = saved(1, z.strictObject({ tools: z.array(ownTool), ...forTools }));
