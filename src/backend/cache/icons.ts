/** The icons that the pages, the properties and the tag groups of a project name. People write them by hand, so any can be wrong. */
import { entriesFor } from '#backend/files/entries.ts';
import { WORK } from '#backend/files/first-page.ts';
import type { Pages } from '#backend/files/formats.ts';
import type { BroughtIcon } from '#backend/files/for-page.ts';
import { PAGES, PROPERTIES, tagGroupAt } from '#backend/files/places.ts';
import type { Shared } from '#backend/files/read.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';
import { iconName, type IconName, noIcon } from '#calls/shapes/icons.ts';
import type { InstalledHere } from './for-page.ts';

/** The icons that a project can name besides those of Glopper. */
export const iconsFor = ({ icons }: Pick<InstalledHere, 'icons'>, uses: ReadonlySet<string>): readonly BroughtIcon[] =>
  entriesFor(icons, uses);

interface Around {
  readonly icons: readonly BroughtIcon[];
  /** The extensions of the project that can be used here. */
  readonly uses: ReadonlySet<string>;
  /** And those that can't. Which ones is said already, so nothing of theirs is missing as well. */
  readonly without: Pick<ReadonlySet<string>, 'has'>;
}

/** Why nobody can draw an icon with this name. */
function whyNone(name: string, { icons, uses }: Around): string {
  const extension = extensionOf(name);
  if (!isWhole(name)) return noIcon(name);
  if (!uses.has(extension))
    return `icon ${name} is not available here. Fix the name or add its extension to this project`;
  return `unknown icon ${name}${toUse(idsOf(icons.filter((one) => one.extension === extension)))}`;
}

interface Naming {
  readonly name: string;
  readonly icon?: string | null;
}
type Drawn<Of extends Naming> = Omit<Of, 'icon'> & { readonly icon?: IconName & Of['icon'] };
type Page = Pages['pages'][number];
type DrawnTab = Drawn<Page['tabs'][number]>;
type MapOf<All> = All extends ReadonlyMap<string, infer Of> ? Of : never;
export type DrawnTagGroup = Drawn<MapOf<Shared['tags']>>;
export interface DrawnPage extends Omit<Drawn<Page>, 'tabs'> {
  readonly tabs: readonly DrawnTab[];
}

/** What names an icon that nobody here can draw is as if it named none. The notices say which. */
export function iconsIn({ pages, properties, tags }: Pick<Shared, 'pages' | 'properties' | 'tags'>, around: Around) {
  const notices: string[] = [];
  const known = new Set(idsOf(around.icons));
  const isDrawn = (icon: Naming['icon']): icon is IconName =>
    typeof icon === 'string' && (isWhole(icon) ? known.has(icon) : iconName.safeParse(icon).success);
  const drawn = <Of extends Naming>(one: Of, what: string): Drawn<Of> => {
    const { icon, ...rest } = one;
    if (isDrawn(icon)) return { ...rest, icon };
    if (typeof icon === 'string' && !around.without.has(extensionOf(icon)))
      notices.push(`${what} ${one.name}: ${whyNone(icon, around)}`);
    return rest;
  };
  const [first = WORK, ...others] = pages?.pages ?? []; // one whose pages nobody can read still shows its work
  return {
    pages: [first, ...others].map((page): DrawnPage =>
      Object.assign(drawn(page, `${PAGES}: Page`), { tabs: page.tabs.map((tab) => drawn(tab, `${PAGES}: Tab`)) }),
    ),
    properties: (properties?.properties ?? []).map((one) => drawn(one, `${PROPERTIES}: Property`)),
    tags: new Map(Array.from(tags, ([id, one]) => [id, drawn(one, `${tagGroupAt(id)}: Tag group`)])),
    notices,
  };
}
