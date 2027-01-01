/** The types whose records each are of a finer type, such as an asset. Which finer one it is decides the stages. */
import { definitions, ownProperty } from './definitions.ts';
import type { Named } from './lists.ts';
import { recordsOf } from './type-names.ts';
import type { Above, TypeOfExtension } from './types-of-extensions.ts';
import { wholeId, wholeIn } from './whole-ids.ts';
import { stagedTypes } from './work.ts';

/** Those of Glopper itself. */
export const OF_GLOPPER: readonly Above[] = definitions.types.flatMap(({ id, slots }) => {
  if (slots?.subtype === undefined || !stagedTypes.includes(id)) return [];
  return { id, many: recordsOf(id), property: ownProperty(slots.subtype), files: 'project' as const };
});

/** What an extension says of its types, as far as it matters here. */
interface Typed {
  readonly id: string;
  readonly types: readonly {
    readonly id: string;
    readonly many?: string | undefined;
    readonly files?: 'project' | undefined;
    readonly subtype?: Named | undefined;
  }[];
}
/** Those of an extension. */
export const withFiner = ({ id: extension, types }: Typed): Above[] =>
  types.flatMap(({ id, many, files, subtype }) =>
    subtype === undefined || many === undefined
      ? []
      : {
          id: wholeId(extension, id),
          many,
          property: { id: wholeId(extension, subtype.id), name: subtype.name },
          ...(files && { files }),
        },
  );

/** All that the types of an extension can be finer ones of: those of Glopper, its own, and those of the extensions it needs. */
export const aboveFor = (all: readonly Typed[]): Above[] => [...OF_GLOPPER, ...all.flatMap(withFiner)];

/** The one that `of` names in an extension. */
export const aboveIn = (extension: string, of: string, all: readonly Above[]): Above | undefined =>
  all.find(({ id }) => id === of || id === wholeIn(extension, of));

/** Whether somebody moves each of its records by hand, since neither it nor a finer one has stages. */
export const isMoved = ({ stages, subtype }: TypeOfExtension): boolean => stages === undefined && subtype === undefined;
