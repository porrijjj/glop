/** What the author of an extension can't see in its own file: names in its sections that nothing has, and those that others have too. */
import type { OwnProperty } from '#backend/files/property.ts';
import { idsOf, joined } from '#backend/rules/lists.ts';
import { extensionOf, isWhole, wholeId } from '#backend/rules/whole-ids.ts';
import { collectionsOf } from './collections.ts';
import { withoutRules } from './extension-here.ts';
import type { Installed } from './from.ts';
import { sameName } from './properties.ts';
import { addedBy } from './record-properties.ts';

/** What is wrong with an extension, with its ID. */
type Wrong = readonly [extension: string, why: string];

/** All there is on this computer, as a project with these properties that uses every extension would have it. */
function everythingOf(installed: Installed, own: readonly OwnProperty[]) {
  const usable = installed.extensions.filter(({ why }) => why === undefined);
  const uses = new Set([...installed.own, ...idsOf(usable)]);
  const { all: properties } = addedBy(own, installed, { uses, without: new Map(), groups: [] });
  // The lists of all assets are only there with an extension that has some, so there is always one here
  const extensions = [...usable.flatMap(({ forAssets }) => forAssets ?? []), withoutRules('', '')];
  return { uses, ...collectionsOf({ statuses: [], properties, tags: [], tag_groups: [], extensions }) };
}

/**
 * What is wrong with the names in the sections of each extension, one sentence each. A name of an extension that isn't here
 * can be right. Any other property that nobody knows can be one of a project, so nothing says that it is wrong.
 */
export function wrongInSections(installed: Installed): readonly Wrong[] {
  const { uses, all: lists, ids, properties } = everythingOf(installed, []);
  const own = installed.sections.filter(({ id }) => !isWhole(id));
  const names = [...lists.keys()].filter((name) => !name.includes('.'));

  /** `wrong` is what to say when its `owner` is here, or when nobody but glop can have such a name. */
  const say = (named: string, owner: string, wrong: string): string[] => {
    if (owner === '' || uses.has(owner)) return [wrong];
    const isBroken = installed.extensions.some(({ id }) => id === owner); // which its own line says
    return isBroken
      ? []
      : [
          `refers to ${named}, which only works when the extension ${owner} is installed. That extension isn't installed here`,
        ];
  };
  const ofSection = (named: string | undefined): string[] =>
    named === undefined || installed.sections.some(({ id }) => id === named)
      ? []
      : say(named, extensionOf(named), `refers to unknown section ${named}. Use ${joined(idsOf(own))}`);
  const ofData = (named: string): string[] => {
    if (lists.has(named)) return [];
    const [owner = '', list] = named.split('.');
    const isOfExtension = list !== undefined && !lists.has(owner);
    return say(named, isOfExtension ? owner : '', `refers to unknown data ${named}. Use ${joined(names)}`);
  };
  const ofProperty = (named: string): string[] => {
    const owner = extensionOf(named);
    if (owner === '' || properties.some(({ id }) => id === ids.property('', named))) return [];
    return say(named, owner, `refers to ${named}, but the extension ${owner} has no such property`);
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

/**
 * Properties of extensions with the name of another one, one sentence each. Records have both, so nobody could tell them
 * apart. `own` are those of the project that somebody is in.
 */
export function sameNames(installed: Installed, own: readonly OwnProperty[]): readonly Wrong[] {
  const { all, ids } = everythingOf(installed, own);
  const { properties = [], order } = all.get('work') ?? {};
  const byName = Map.groupBy([...properties, ...(order ? [order] : [])], ({ name }) => sameName(name));
  const ofProject = new Set(own.map(({ id }) => ids.property('', id)));
  const ofGroups = new Map(
    installed.extensions.flatMap(({ id, forAssets }) =>
      (forAssets?.tag_groups ?? []).map((group) => [ids.property(id, group.id), wholeId(id, group.id)]),
    ),
  );
  const said = (id: string) =>
    (isWhole(id) ? id : ofGroups.get(id)) ?? `one from ${ofProject.has(id) ? 'this project' : 'glop'}`;
  return installed.properties.flatMap(({ id, extension, name }) =>
    (byName.get(sameName(name)) ?? [])
      .filter((other) => other.id !== id)
      .map((other): Wrong => [
        extension,
        `Property ${name} (${id}) has the same name as ${said(other.id)}. Choose another name so people can tell them apart`,
      ]),
  );
}
