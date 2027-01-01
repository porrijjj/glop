/** The icons and the types of files that an extension names. It only knows those of Glopper and its own. */
import { joined } from '#backend/rules/lists.ts';
import { extensionOf, isWhole, wholeId } from '#backend/rules/whole-ids.ts';
import { OWN_FILE_TYPES } from './file-type.ts';
import type { SavedExtension } from './extension.ts';
import type { ForPage } from './for-page.ts';

interface WithStages {
  readonly id: string;
  readonly stages: readonly { readonly id: string; readonly file_types?: readonly string[] }[];
}

/** An extension only knows the types of files of Glopper and its own. One sentence for each other that a stage names. */
export function strangeFileTypes({ id: extension, stages }: WithStages, { fileTypes }: ForPage): string[] {
  const own = fileTypes.map(({ id }) => wholeId(extension, id));
  const known = new Set<string>([...OWN_FILE_TYPES, ...own]);
  const orOwn = own[0] === undefined ? '' : ` or one this extension adds, such as ${own[0]}`;
  return stages.flatMap(({ id, file_types: named = [] }) =>
    named
      .filter((one) => !known.has(one))
      .map(
        (one) => `Stage ${id}: unknown file type ${one}. Use a built-in file type (${joined(OWN_FILE_TYPES)})${orOwn}`,
      ),
  );
}

/** What it names an icon for. */
interface Naming {
  readonly name: string;
  readonly icon?: string;
}
interface WithIcons extends Pick<SavedExtension, 'icons' | 'file_types' | 'views' | 'properties'> {
  readonly id: string;
  readonly file_properties?: readonly Naming[];
  readonly types?: readonly Naming[];
}

/** An extension only knows the icons of Glopper and its own. One sentence for each other that it names. */
export function strangeIcons({
  id: extension,
  icons: own = {},
  file_types = [],
  views = [],
  properties = [],
  file_properties = [],
  types = [],
}: WithIcons): string[] {
  const known = new Set(Object.keys(own).map((id) => wholeId(extension, id)));
  const strange = (what: string, all: readonly Naming[]) =>
    all.flatMap(({ name, icon }) => {
      if (icon === undefined || !isWhole(icon) || known.has(icon)) return [];
      const why =
        extensionOf(icon) === extension
          ? `unknown icon ${icon}; fix the name or add it to icons`
          : `cannot use icon ${icon}; an extension can only use its own icons and those of Glopper`;
      return `${what} ${name}: ${why}`;
    });
  return [
    ...strange('Type', types),
    ...strange('File type', file_types),
    ...strange('View', views),
    ...strange('Property', properties),
    ...strange('File property', file_properties),
  ];
}
