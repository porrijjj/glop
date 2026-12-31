/** What a record says about itself. Everything else about it follows from its files and reviews. */
import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type * as formats from '#backend/files/formats.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import type { Saying } from '#backend/files/values.ts';
import { aRecord } from '#backend/rules/type-names.ts';
import type { Said } from './said.ts';
import { type Sets, valuesWith } from './values-text.ts';

/** The same with what somebody says about it now, and what happens to it with that. */
export function stagedWith(
  now: Before,
  { type, subtype, text, events }: Pick<SavedStaged, 'type' | 'subtype' | 'text'> & Pick<Saying, 'events'>,
  said: Said,
  id?: string,
): { readonly text: formats.StagedWork; readonly sets: Sets } {
  const { rename, description, mentions, properties } = said;
  if (mentions) throw new Refused(`${text.name} is ${aRecord(type)}; only epics and tasks can have mentions`);
  const itself = { id, name: text.name };
  const values =
    properties &&
    valuesWith(now, { text, events }, Object.entries(properties), {
      type,
      ...(subtype !== undefined && { subtype }),
      itself,
    });
  return {
    text: {
      ...text,
      ...(rename !== undefined && { name: rename }),
      ...(description !== undefined && { about: description }),
      ...(values && { properties: values.properties }),
    },
    sets: values?.sets ?? [],
  };
}
