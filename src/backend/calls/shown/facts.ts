/** What File info says about a file, one fact after another. */
import type { Now } from '#backend/cache/now.ts';
import type { SeenFile } from '#backend/cache/stored.ts';
import { typeNameOf } from '#backend/files/file-type.ts';
import { isAddress } from '#backend/rules/files.ts';
import { lookBeside, OWN } from '#backend/rules/pills.ts';
import type { ListedFile, Property } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { file } from '#calls/shapes/files.ts';

export type File = Given<typeof file>;
export type Fact = File['info']['facts'][number];

export const dateFact = (id: string, name: string, at: number): Fact => ({
  id,
  name,
  kind: 'date-time',
  value: new Date(at).toISOString(),
});

export const updated = (seen?: SeenFile): Fact[] => (seen ? [dateFact('updated', 'Updated', seen.changed)] : []);

export function typeFact({ types }: Now, path: string): Fact[] {
  const name = typeNameOf(types, path) ?? (isAddress(path) ? 'Web page' : 'Other file');
  return [
    { id: 'type', name: 'File type', kind: 'file-type', value: name, icon: 'file-type', color: OWN['file-type'] },
  ];
}

export const programFact = (program: string | undefined): Fact[] =>
  program === undefined ? [] : [{ id: 'program', name: 'Program', kind: 'text', value: program }];

/** What somebody recorded about it. Only what its extension declares means anything. */
export function recordedFacts(
  { setup }: Now,
  { properties = {} }: Pick<ListedFile, 'properties'>,
  declared: ReadonlyMap<string, Property>,
): Fact[] {
  return Object.entries(properties).flatMap(([id, value]) => {
    const property = declared.get(id);
    if (!property) return [];
    const choice = property.choices?.find((one) => one.id === value);
    const { name, kind, icon } = property;
    const own = icon === undefined ? {} : { icon };
    const look = kind === 'choice' ? lookBeside(property, setup.collections.properties) : own;
    return [{ id: `property:${id}`, name, kind, value: choice?.name ?? value, ...look }];
  });
}
