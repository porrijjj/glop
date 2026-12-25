import types from '#types.json' with { type: 'json' };
import type { IconName } from '#calls/shapes/icons.ts';
import type { Formats } from './formats.ts';

type Said = Formats['types'];
interface Definitions extends Omit<Said, 'types'> {
  readonly types: readonly (Said['types'][number] & { readonly icon: IconName })[];
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- TypeScript reads each word in a JSON file as any text
const said = types as Said & Pick<Definitions, 'types'>;

/**
 * What types.json says every record can be, and what is worked out for it. The old version reads the same file, so what only
 * this one knows is added here: Working and Free are no status of work.
 */
export const definitions: Definitions = {
  ...said,
  calculated: said.calculated.map((one) => (one.how === 'busy' ? Object.assign({}, one, { id: 'user-status' }) : one)),
};
