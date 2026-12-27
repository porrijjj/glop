/** What an event can say about how somebody made it, such as the harness an agent ran in. */
import { definitions, type Info } from './definitions.ts';

export const infoProperties: readonly (Info & { readonly id: string })[] = definitions.properties.flatMap(
  ({ id, types: { event } }) => (typeof event === 'object' && 'info' in event ? [{ id, ...event.info }] : []),
);
