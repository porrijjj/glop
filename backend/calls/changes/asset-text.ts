/** What an asset says about itself. Everything else about it follows from its files and reviews. */
import { isCalled } from '#backend/rules/names.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { Asset } from '#backend/files/formats.ts';
import { idsOf, joined } from '#backend/rules/lists.ts';
import type { GroupWithTags } from '#backend/rules/shapes.ts';
import { choicesOf } from '#backend/rules/tags.ts';
import { choose, type Given, given } from './choose.ts';
import { idsIn, type Said } from './task-text.ts';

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
): GroupWithTags {
  const { ids } = setup.collections;
  const found = groups.find(
    ({ group }) => ids.property(extension, group.id) === called || group.id === called || isCalled(called, group),
  );
  if (found) return found;
  throw new Refused(
    `${called} is not a tag group for this. Use ${joined(groups.map(({ group }) => group.name))}`,
    'properties',
  );
}

/** Its tags with those somebody chose for some groups, each in the list of whoever declares it. */
function tagsOf(now: Now, here: ExtensionHere, text: Asset, said: Readonly<Record<string, Given>>) {
  const { ids } = now.setup.collections;
  const { id: extension } = here.extension;
  const groups = groupsFor(here, text.type);
  let all = [...text.tags, ...text.project_tags];
  for (const [called, value] of Object.entries(said)) {
    const { group, tags } = groupCalled(now, extension, groups, called);
    const chosen = given(value, group, group.several === true).map((one) => {
      const known = tags.find(({ id }) => ids.choice(extension, group.id, id) === one);
      return (known ?? choose(tags, String(one), `a tag of ${group.name}`)).id;
    });
    all = [...all.filter((tag) => !idsOf(tags).includes(tag)), ...new Set(chosen)];
  }
  const own = new Set(idsOf(here.tags.tags));
  const isOurs = (tag: string) => own.has(tag) || text.project_tags.includes(tag);
  return { tags: all.filter((tag) => !isOurs(tag)), project_tags: all.filter(isOurs) };
}

/** What only an epic or a task can say. */
const unfit = ({ requestedBy, mentions, branch, pullRequest }: Said) =>
  [
    [requestedBy, 'somebody who asked for it'],
    [mentions, 'mentions'],
    [branch, 'a branch'],
    [pullRequest, 'a pull request'],
  ].find(([value]) => value !== undefined)?.[1];

/** The same with what somebody says about it now. */
export function assetWith(now: Now, here: ExtensionHere, text: Asset, said: Said): Asset {
  const what = unfit(said);
  if (what !== undefined) throw new Refused(`${text.name} is an asset, and only an epic or a task has ${String(what)}`);
  const { rename, description, epics, properties } = said;
  return {
    ...text,
    ...(rename !== undefined && { name: rename }),
    ...(description !== undefined && { about: description }),
    ...(epics && { epics: idsIn(now, epics, 'epic') }),
    ...(properties && tagsOf(now, here, text, properties)),
  };
}
