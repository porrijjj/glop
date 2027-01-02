/** What extensions bring to the page, with everything Glopper has to know to use it. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import { type Brought, OWN_FOR_PAGE } from '#backend/files/for-page.ts';
import { guidesOf } from '#backend/files/guide.ts';
import { iconsOf } from '#backend/files/icon.ts';
import { isInEvery } from '#backend/files/needs.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { drawnIn, linkTypesIn, typesIn, withViewers } from './with-code.ts';

type Brings = InstalledExtension;

/**
 * All there is: what Glopper brings itself, and what each extension does. Those that come with Glopper are its `own`.
 */
export function broughtBy(all: readonly Brings[], own: readonly Brings[]): Brought {
  const views = all.flatMap((one) => drawnIn(one, 'View', one.views));
  const sections = all.flatMap((one) => drawnIn(one, 'Section', one.sections));
  const recordTabs = all.flatMap((one) => drawnIn(one, 'Tab', one.recordTabs));
  const propertyKinds = all.flatMap((one) => drawnIn(one, 'Property kind', one.propertyKinds));
  const properties = all.flatMap((one) =>
    one.properties.map((property) =>
      Object.assign({}, property, { id: wholeId(one.id, property.id), extension: one.id }),
    ),
  );
  const choices = all.flatMap((one) =>
    one.choices.map((more) => Object.assign({}, more, { extension: one.id, by: one.name })),
  );
  return {
    inEvery: own.filter(isInEvery).map(({ id }) => id),
    icons: all.flatMap(iconsOf),
    types: withViewers(all.flatMap((one) => typesIn(one, own.includes(one)))),
    linkTypes: all.flatMap(linkTypesIn),
    views: [...OWN_FOR_PAGE.views, ...views],
    sections: [...OWN_FOR_PAGE.sections, ...sections],
    recordTabs: [...OWN_FOR_PAGE.recordTabs, ...recordTabs],
    properties,
    choices,
    propertyKinds,
    guides: all.flatMap(guidesOf),
  };
}
