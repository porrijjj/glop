/** What somebody says about the tags and the other properties of an asset. */
import type { Now } from '#backend/cache/now.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { Asset } from '#backend/files/formats.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { isCalled } from '#backend/rules/names.ts';
import type { GroupWithTags } from '#backend/rules/shapes.ts';
import { choicesOf } from '#backend/rules/tags.ts';
import { choose, type Given, given } from './choose.ts';
import { valuesWith } from './values-text.ts';

/** The tag groups of the type and of the project, each with the tags that fit. */
const groupsFor = ({ types, tags }: ExtensionHere, type: string): GroupWithTags[] => {
  const own = types.get(type);
  if (!own) return [];
  const fit = own.choices.flatMap((group) => group.tags);
  return choicesOf({ tag_groups: [...own.tag_groups, ...tags.tag_groups], tags: [...fit, ...tags.tags] });
};

/** Also by the ID that the whole project has for it, which is what the page knows. */
function groupCalled(
  { setup }: Now,
  extension: string,
  groups: readonly GroupWithTags[],
  called: string,
): GroupWithTags | undefined {
  const { ids } = setup.collections;
  return groups.find(
    ({ group }) => ids.property(extension, group.id) === called || group.id === called || isCalled(called, group),
  );
}

/**
 * Its tags with those somebody chose for some groups, each in the list of whoever declares it, and its other properties. A
 * tag group keeps its word.
 */
export function assetValues(now: Now, here: ExtensionHere, text: Asset, said: Readonly<Record<string, Given>>) {
  const { ids } = now.setup.collections;
  const { id: extension } = here.extension;
  const groups = groupsFor(here, text.type);
  let all = [...text.tags, ...text.project_tags];
  const others: [string, Given][] = [];
  for (const [called, value] of Object.entries(said)) {
    const found = groupCalled(now, extension, groups, called);
    if (!found) {
      others.push([called, value]);
      continue;
    }
    const { group, tags } = found;
    const chosen = given(value, group, group.several === true).map((one) => {
      const known = tags.find(({ id }) => ids.choice(extension, group.id, id) === one);
      return (known ?? choose(tags, String(one), `a tag of ${group.name}`)).id;
    });
    all = [...all.filter((tag) => !idsOf(tags).includes(tag)), ...new Set(chosen)];
  }
  const own = new Set(idsOf(here.tags.tags));
  const isOurs = (tag: string) => own.has(tag) || text.project_tags.includes(tag);
  const names = groups.map(({ group }) => group.name);
  return {
    tags: all.filter((tag) => !isOurs(tag)),
    project_tags: all.filter(isOurs),
    properties: valuesWith(now.setup, text.properties, others, { type: 'asset', others: names }),
  };
}
