import types from './types.json' with { type: 'json' };
import type { IconName } from '#calls/shapes/icons.ts';
import type { Formats } from './formats.ts';

type Said = Formats['types'];
interface Definitions extends Omit<Said, 'types'> {
  readonly types: readonly (Said['types'][number] & { readonly icon: IconName })[];
}

/** What types.json says every record can be, and what is worked out for it. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- TypeScript reads each word in a JSON file as any text
export const definitions = types as Definitions;
