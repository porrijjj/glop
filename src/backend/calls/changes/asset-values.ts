/** What somebody says about the tags and the other properties of an asset. */
import type { Now } from '#backend/cache/now.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { Before } from '#backend/calls/does.ts';
import { calledIn } from '#backend/calls/meant.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { idsOf } from '#backend/rules/lists.ts';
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

/** What somebody can mean beside a property that has the same name, with the ID that the whole project has for it. */
function groupCalled({ setup }: Now, extension: string, groups: readonly GroupWithTags[], called: string) {
  const { ids } = setup.collections;
  const own = groups.map((one) => ({ id: ids.property(extension, one.group.id), name: one.group.name, one }));
  const others = setup.properties.withOwn.filter(({ types }) => types.includes('asset'));
  const isExact = [...own, ...others].some(({ id }) => id === called);
  const exact = isExact ? undefined : groups.find(({ group }) => group.id === called);
  if (exact) return exact;
  const found = calledIn<{ readonly id: string; readonly name: string }>([...own, ...others], called);
  return own.find((one) => one === found)?.one;
}

/**
 * Its tags with those somebody chose for some groups, each in the list of whoever declares it, and its other properties. A
 * tag group keeps its ID and its name.
 */
export function assetValues(
  now: Before,
  here: ExtensionHere,
  { text, events }: Pick<SavedAsset, 'text' | 'events'>,
  said: Readonly<Record<string, Given>>,
  asset?: string,
) {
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
  const { properties, sets } = valuesWith(now, { text, events }, others, {
    type: 'asset',
    others: names,
    itself: { id: asset, name: text.name },
  });
  return { says: { tags: all.filter((tag) => !isOurs(tag)), project_tags: all.filter(isOurs), properties }, sets };
}
