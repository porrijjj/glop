/** The lists of what helps with the work: validations, tools and guides. */
import type { Extension } from '#backend/rules/shapes.ts';
import { type Collection, NAME, type Naming, slotsFor } from './collection.ts';
import { appliesTo, askedBy, comesFrom, stageOf } from './of-extensions.ts';
import { type Declared, ofTypes } from './of-types.ts';

/** What an extension has to work with. */
export function helpOf(extension: Extension, declared: Declared, named: Naming): Collection[] {
  const subtype = appliesTo(extension, declared);
  const asked = askedBy(extension, declared);
  const instead = {
    // Right behind which types it is for stands what it asks a record of those
    [subtype.id]: [subtype, ...asked],
    stage: [named(stageOf(extension, extension.types))],
  };
  const listOf = (name: 'validations' | 'tools', type: string, column: string): Collection => {
    const from = { 'comes-from': [comesFrom(extension[name].length > 0 ? [extension] : [])] };
    return {
      name,
      kinds: [name],
      types: [type],
      properties: ofTypes([type], { order: NAME, instead: { ...instead, ...from } }),
      order: NAME,
      slots: slotsFor([type], { asked }),
      column,
    };
  };
  return [listOf('validations', 'validation', 'Proves'), listOf('tools', 'tool', 'Use')];
}

export const guidesOf = ({ guiding = [] }: Declared): Collection => ({
  name: 'guides',
  kinds: ['guides'],
  types: ['guide'],
  properties: ofTypes(['guide'], { order: NAME, instead: { 'comes-from': [comesFrom(guiding)] } }),
  order: NAME,
  slots: slotsFor(['guide'], {}),
  column: 'When to read',
});
