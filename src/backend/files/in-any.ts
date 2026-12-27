/** What can be known of a project whichever Glopper saved it, without looking at anything else in it. */
import { z } from 'zod';
import { whyOther } from './edition.ts';
import { textsIn } from './look.ts';
import { text } from './pieces.ts';
import { PROJECT } from './places.ts';
import { Problems } from './problems.ts';

const NAME = { says: z.looseObject({ name: text }) };
export const nameIn = (root: string): string | undefined => new Problems().read(NAME, textsIn(root), PROJECT)?.name;

/** Why this Glopper can't use it. */
export const whyOtherIn = (root: string): string | undefined => whyOther(() => textsIn(root).text(PROJECT));

const EXTENSIONS = { says: z.looseObject({ extensions: z.array(z.looseObject({ id: z.string() })) }) };
/** The IDs of the extensions it uses. */
export const extensionsIn = (root: string): string[] =>
  new Problems().read(EXTENSIONS, textsIn(root), PROJECT)?.extensions.map(({ id }) => id) ?? [];
