/** The icons and the types of files that an extension names. It only knows those of Glopper, its own, and those of the extensions that it needs. */
import { joined } from '#backend/rules/lists.ts';
import { extensionOf, isWhole, wholeId } from '#backend/rules/whole-ids.ts';
import { OWN_FILE_TYPES } from './file-type.ts';
import type { SavedExtension } from './extension.ts';
import type { ForPage } from './for-page.ts';

interface WithStages {
  readonly id: string;
  readonly stages: readonly { readonly id: string; readonly file_types?: readonly string[] }[];
}

/** An extension that this one needs, as far as anybody knows it. */
type Other = Pick<ForPage, 'fileTypes' | 'icons'> & { readonly id: string };
interface Known {
  readonly needs: readonly { readonly id: string }[];
  readonly others: readonly Other[];
}
/** Whether it is of one that it needs and that nobody knows yet. */
const isOpen = (named: string, { needs, others }: Known) => {
  const owner = extensionOf(named);
  return needs.some(({ id }) => id === owner) && others.every(({ id }) => id !== owner);
};

/** An extension only knows the types of files of Glopper, its own, and those of extensions that it needs. One sentence for each other that it names. */
export function strangeFileTypes(
  { id: extension, stages }: WithStages,
  { fileTypes }: Pick<ForPage, 'fileTypes'>,
  known: Known,
): string[] {
  const own = fileTypes.map(({ id }) => wholeId(extension, id));
  const all = [
    ...fileTypes.map((one) => ({ ...one, id: wholeId(extension, one.id) })),
    ...known.others.flatMap(({ id: owner, fileTypes: its }) =>
      its.map((one) => Object.assign({}, one, { id: wholeId(owner, one.id) })),
    ),
  ];
  const isKnown = (one: string) =>
    OWN_FILE_TYPES.some((id) => id === one) || all.some(({ id }) => id === one) || isOpen(one, known);
  const orOwn = own[0] === undefined ? '' : `, one this extension adds (such as ${own[0]}),`;
  const unknown = (named: string) =>
    `unknown file type ${named}. Use a built-in file type (${joined(OWN_FILE_TYPES)})${orOwn} or one from an extension in needs`;
  return [
    ...stages.flatMap(({ id, file_types: named = [] }) =>
      named.filter((one) => !isKnown(one)).map((one) => `Stage ${id}: ${unknown(one)}`),
    ),
    ...fileTypes.flatMap(({ id, viewer }) => {
      if (viewer === undefined) return [];
      if (!isKnown(viewer)) return `File type ${id}: ${unknown(viewer)}`;
      const lacks = all.some((one) => one.id === viewer && one.page === undefined);
      return lacks
        ? `File type ${id}: ${viewer} has no page of its own. Use a built-in file type or one with its own page`
        : [];
    }),
  ];
}

/** What it names an icon for. */
interface Naming {
  readonly name: string;
  readonly icon?: string;
}
interface WithIcons extends Pick<SavedExtension, 'icons' | 'file_types' | 'link_types' | 'views' | 'properties'> {
  readonly id: string;
  readonly file_properties?: readonly Naming[];
  readonly types?: readonly Naming[];
}

/** The same for icons. */
export function strangeIcons(
  {
    id: extension,
    icons: own = {},
    file_types = [],
    link_types = [],
    views = [],
    properties = [],
    file_properties = [],
    types = [],
  }: WithIcons,
  around: Known,
): string[] {
  const known = new Set(
    [{ id: extension, icons: own }, ...around.others].flatMap(({ id: owner, icons }) =>
      Object.keys(icons).map((id) => wholeId(owner, id)),
    ),
  );
  const isOfNeeded = (icon: string) => around.needs.some(({ id }) => id === extensionOf(icon));
  const strange = (what: string, all: readonly Naming[]) =>
    all.flatMap(({ name, icon }) => {
      if (icon === undefined || !isWhole(icon) || known.has(icon) || isOpen(icon, around)) return [];
      const why =
        extensionOf(icon) === extension
          ? `unknown icon ${icon}; fix the name or add it to icons`
          : isOfNeeded(icon)
            ? `unknown icon ${icon}; fix the name`
            : `cannot use icon ${icon}; an extension can only use its own icons, Glopper’s, and those of extensions in its needs`;
      return `${what} ${name}: ${why}`;
    });
  return [
    ...strange('Type', types),
    ...strange('File type', file_types),
    ...strange('Link type', link_types),
    ...strange('View', views),
    ...strange('Property', properties),
    ...strange('File property', file_properties),
  ];
}
