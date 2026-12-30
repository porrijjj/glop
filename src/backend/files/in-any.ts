/** What one file says of a project without anything else in it, mostly whichever Glopper saved it. */
import { z } from 'zod';
import { whyOther } from './edition.ts';
import * as formats from './formats.ts';
import type { Files } from './look.ts';
import { text } from './pieces.ts';
import { PROJECT, PROPERTIES } from './places.ts';
import { Problems } from './problems.ts';

type Texts = Pick<Files, 'text'>;

const NAME = { says: z.looseObject({ name: text }) };
const EXTENSIONS = { says: z.looseObject({ extensions: z.array(z.looseObject({ id: z.string() })) }) };

export interface About {
  /** None when nobody can read it. */
  readonly name: string | undefined;
  /** Why this Glopper can't use it. */
  readonly whyOther: string | undefined;
  /** The IDs of the extensions it uses. */
  readonly extensions: readonly string[];
}

export const aboutIn = (files: Texts): About => ({
  name: new Problems().read(NAME, files, PROJECT)?.name,
  whyOther: whyOther(() => files.text(PROJECT)),
  extensions: new Problems().read(EXTENSIONS, files, PROJECT)?.extensions.map(({ id }) => id) ?? [],
});

/** The properties that it adds to records. */
export const propertiesIn = (files: Texts): formats.Properties['properties'] =>
  new Problems().read(formats.properties, files, PROPERTIES)?.properties ?? [];
