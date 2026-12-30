/** The lists of what helps with the work: validations, tools and guides. */
import type { Extension } from '#backend/rules/shapes.ts';
import { type Collection, NAME, type Naming, slotsFor } from './collection.ts';
import { appliesTo, askedBy, comesFrom, stageOf } from './of-extensions.ts';
import { type Declared, ofTypes } from './of-types.ts';

/** What an extension has to work with. */
export function helpOf(extension: Extension, declared: Declared, named: Naming): Collection[] {
  const subtype = appliesTo(extension, declared);
  const instead = {
    ...askedBy(extension, declared),
    [subtype.id]: [subtype],
    stage: [named(stageOf(extension, extension.types))],
  };
  const from = (rows: readonly unknown[]) => ({ 'comes-from': [comesFrom(rows.length > 0 ? [extension] : [])] });
  return [
    {
      name: 'validations',
      kinds: ['validations'],
      types: ['validation'],
      properties: ofTypes(['validation'], { order: NAME, instead: { ...instead, ...from(extension.validations) } }),
      order: NAME,
      slots: slotsFor(['validation'], { instead }),
      column: 'Proves',
    },
    {
      name: 'tools',
      kinds: ['tools'],
      types: ['tool'],
      properties: ofTypes(['tool'], { order: NAME, instead: { ...instead, ...from(extension.tools) } }),
      order: NAME,
      slots: slotsFor(['tool'], { instead }),
      column: 'Use',
    },
  ];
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
