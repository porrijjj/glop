/** What the author of an extension can't see in its own file: names in its sections that nothing has. */
import { idsOf, joined } from '#backend/rules/lists.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';
import { collectionsOf } from './collections.ts';
import { withoutRules } from './extension-here.ts';
import type { Installed } from './from.ts';
import { addedBy } from './record-properties.ts';

/** All there is on this computer, as a project that uses every extension would have it. */
function everythingOf(installed: Installed) {
  const usable = installed.extensions.filter(({ why }) => why === undefined);
  const uses = new Set([...installed.own, ...idsOf(usable)]);
  const { all: properties } = addedBy([], installed, { uses, without: new Map(), groups: [] });
  // The lists of all assets are only there with an extension that has some, so there is always one here
  const extensions = [...usable.flatMap(({ forAssets }) => forAssets ?? []), withoutRules('', '')];
  return { uses, ...collectionsOf({ statuses: [], properties, tags: [], tag_groups: [], extensions }) };
}

/**
 * What is wrong with the names in the sections of each extension, one sentence each. A name of an extension that isn't here
 * can be right. Any other property that nobody knows can be one of a project, so nothing says that it is wrong.
 */
export function wrongInSections(installed: Installed): readonly (readonly [extension: string, why: string])[] {
  const { uses, all: lists, ids, properties } = everythingOf(installed);
  const own = installed.sections.filter(({ id }) => !isWhole(id));
  const names = [...lists.keys()].filter((name) => !name.includes('.'));

  /** `wrong` is what to say when its `owner` is here, or when nobody but glop can have such a name. */
  const say = (named: string, owner: string, wrong: string): string[] => {
    if (owner === '' || uses.has(owner)) return [wrong];
    const isBroken = installed.extensions.some(({ id }) => id === owner); // which its own line says
    return isBroken ? [] : [`works with ${named} only when the extension ${owner} is installed, which it isn't here`];
  };
  const ofSection = (named: string | undefined): string[] =>
    named === undefined || installed.sections.some(({ id }) => id === named)
      ? []
      : say(named, extensionOf(named), `names unknown section ${named}. Use ${joined(idsOf(own))}`);
  const ofData = (named: string): string[] => {
    if (lists.has(named)) return [];
    const [owner = '', list] = named.split('.');
    const isOfExtension = list !== undefined && !lists.has(owner);
    return say(named, isOfExtension ? owner : '', `names unknown data ${named}. Use ${joined(names)}`);
  };
  const ofProperty = (named: string): string[] => {
    const owner = extensionOf(named);
    if (owner === '' || properties.some(({ id }) => id === ids.property('', named))) return [];
    return say(named, owner, `names ${named}, but the extension ${owner} has no such property`);
  };

  return installed.sections
    .filter(({ id }) => isWhole(id))
    .flatMap(({ extension, name, after, before, data, by = [], properties: has = [] }) =>
      [
        ...ofSection(after ?? before),
        ...(data === undefined ? [] : ofData(data)),
        ...[...by, ...has].flatMap(ofProperty),
      ].map((one) => [extension, `Section ${name} ${one}`] as const),
    );
}
