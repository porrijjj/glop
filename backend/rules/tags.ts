/** The tags of areas and projects. Those of a project are only for its assets: no stage, validation or status depends on one. */
import { duplicates, idsOf, joined } from './lists.ts';
import { assetProperties } from './properties.ts';
import type { Area, Asset, Tag, TagGroup } from './shapes.ts';

/** What an area or a project declares. */
interface Declared<T extends Tag = Tag> {
  readonly tags: readonly T[];
  readonly tag_groups?: readonly TagGroup[];
}

/** A tag group with the tags in it, or those of them that can be chosen. */
export interface GroupWithTags<T extends Tag = Tag> {
  readonly group: TagGroup;
  readonly tags: readonly T[];
}

/** Every tag that names no group is in this one, whoever declares it. */
const TAGS: TagGroup = {
  id: 'tags',
  name: 'Tags',
  about: 'Every tag without a group of its own.',
  icon: 'tag',
  several: true,
};

const byGroup = <T extends Tag>({ tags, tag_groups = [] }: Declared<T>): GroupWithTags<T>[] =>
  [TAGS, ...tag_groups].map((group) => ({ group, tags: tags.filter((tag) => (tag.group ?? TAGS.id) === group.id) }));

/** The tag groups an asset can have a tag of, each with the tags that fit its type. */
export const tagGroupsFor = (area: Area, type: string) =>
  byGroup(area)
    .map(({ group, tags }) => ({ group, tags: tags.filter((tag) => tag.types.includes(type)) }))
    .filter(({ tags }) => tags.length > 0);

export function unknownGroup(id: string, { tag_groups = [] }: Declared, owner: 'area' | 'project'): string {
  const instead =
    tag_groups.length > 0 ? `, so use ${joined(idsOf(tag_groups))}` : `; this ${owner} has no tag groups, so remove it`;
  return `unknown tag group ${id}${instead}`;
}

/** What nothing else beside this tag or tag group can be called: its ID, and its name as one. */
const wordsFor = ({ id, name }: { readonly id: string; readonly name: string }) => [
  id,
  name.toLowerCase().replaceAll(' ', '-'),
];

/** What is wrong with the tags and tag groups an area or a project declares. */
export function declaredProblems(declared: Declared, owner: 'area' | 'project'): string[] {
  const { tags, tag_groups = [] } = declared;
  const known = new Set(idsOf(tag_groups));
  return [
    ...duplicates(tags, 'tag'),
    ...duplicates(tag_groups, 'tag group'),
    ...tags
      .filter((tag) => tag.group !== undefined && !known.has(tag.group))
      .map((tag) => `Tag ${tag.id}: ${unknownGroup(tag.group ?? '', declared, owner)}`),
    ...tag_groups
      .filter((group) => !tags.some((tag) => tag.group === group.id))
      .map((group) => `Tag group ${group.id} has no tags, so give it at least one or remove it`),
    ...tag_groups
      .filter((group) => wordsFor(group).some((word) => assetProperties.has(word)))
      .map(
        (group) =>
          `Tag group ${group.id}: ${assetProperties.has(group.id) ? group.id : group.name} is already a built-in property, so use another ID and name`,
      ),
  ];
}

/** What is wrong with the tags an asset has of one owner. `choices` has each tag group with the tags the asset can have. */
function chosenProblems(
  owner: string,
  declared: readonly Tag[],
  choices: readonly GroupWithTags[],
  chosen: readonly string[],
): string[] {
  const known = idsOf(declared);
  const unique = [...new Set(chosen)];
  return [
    ...unique
      .filter((id) => !known.includes(id))
      .map((id) =>
        known.length > 0
          ? `Unknown tag ${id} for ${owner}, so use ${joined(known)}`
          : `Unknown tag ${id}: ${owner} has no tags, so remove it`,
      ),
    ...unique
      .filter((id) => chosen.indexOf(id) !== chosen.lastIndexOf(id))
      .map((id) => `Duplicate tag ${id}, so list each tag only once`),
    ...choices
      .filter(({ group }) => group.several !== true)
      .map(({ group, tags }) => ({ group, fit: idsOf(tags), both: idsOf(tags).filter((id) => chosen.includes(id)) }))
      .filter(({ both }) => both.length > 1)
      .map(
        ({ group, fit, both }) =>
          `${group.name} takes only one tag, not ${joined(both)}, so pick one of ${joined(fit)}`,
      ),
  ];
}

/** Its type and tags have to be ones the area has. */
export function typeProblems(area: Area, { type, tags = [] }: Asset): string[] {
  if (!idsOf(area.types).includes(type))
    return [`Unknown asset type ${type} for ${area.id}, so use ${joined(idsOf(area.types))}`];
  return [
    ...chosenProblems(area.id, area.tags, tagGroupsFor(area, type), tags),
    ...area.tags
      .filter((tag) => tags.includes(tag.id) && !tag.types.includes(type))
      .map((tag) => `Tag ${tag.id} does not support type ${type} (only ${joined(tag.types)}), so remove it`),
  ];
}

const isTakenBy = (rows: readonly Tag[]) => {
  const taken = new Set(rows.flatMap(wordsFor));
  return (row: Tag) => wordsFor(row).some((word) => taken.has(word));
};

/** The tags of a project as one area can show them beside its own. */
export interface ProjectTags extends Required<Declared> {
  readonly leftOut: readonly string[];
}

/**
 * What the area already has a tag or tag group for stays the area's, so one word never means two things. A tag group that
 * is left out takes its tags along.
 */
export function besideArea(area: Area, project: Declared): { own: ProjectTags; notices: string[] } {
  const tagIsTaken = isTakenBy(area.tags);
  const groupIsTaken = isTakenBy(area.tag_groups ?? []);
  const groups = project.tag_groups ?? [];
  const tag_groups = groups.filter((group) => !groupIsTaken(group));
  const shown = new Set([TAGS.id, ...idsOf(tag_groups)]);
  const tags = project.tags.filter((tag) => !tagIsTaken(tag) && shown.has(tag.group ?? TAGS.id));
  const notice = (what: string, name: string) =>
    `${area.name}: left out ${what} ${name} from glop/tags. ${area.name} already has one with that ID or name, so change its ID and name.`;
  return {
    own: { tag_groups, tags, leftOut: idsOf(project.tags.filter((tag) => !tags.includes(tag))) },
    notices: [
      ...groups.filter(groupIsTaken).map((group) => notice('tag group', group.name)),
      ...project.tags.filter(tagIsTaken).map((tag) => notice('tag', tag.name)),
    ],
  };
}

/** What is wrong with the project tags of an asset. One that is left out is no mistake of the asset. */
export const projectTagProblems = (own: ProjectTags, { project_tags = [] }: Pick<Asset, 'project_tags'>): string[] =>
  chosenProblems(
    'this project',
    own.tags,
    byGroup(own),
    project_tags.filter((id) => !own.leftOut.includes(id)),
  );

/** What an asset has of each tag group, of its area and of its project. */
export function tagsByGroup(
  area: Area,
  { tags = [], project_tags = [] }: Pick<Asset, 'tags' | 'project_tags'>,
  own?: ProjectTags,
): Record<string, string[]> {
  const chosen = [...new Set([...tags, ...project_tags.filter((id) => idsOf(own?.tags ?? []).includes(id))])];
  const together: Declared = {
    tags: [...area.tags, ...(own?.tags ?? [])],
    tag_groups: [...(area.tag_groups ?? []), ...(own?.tag_groups ?? [])],
  };
  return Object.fromEntries(
    byGroup(together).map(({ group, tags: all }) => [group.id, chosen.filter((id) => idsOf(all).includes(id))]),
  );
}
