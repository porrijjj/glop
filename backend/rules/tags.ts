/** The tags of extensions and projects. Those of a project are only for its assets: no stage, validation or status depends on one. */
import { duplicates, idsOf, joined } from './lists.ts';
import { assetProperties } from './properties.ts';
import type { Asset, AssetType, Extension, GroupWithTags, Tag, TagGroup } from './shapes.ts';

/** What an extension or a project declares. */
interface Declared<T extends Tag = Tag> {
  readonly tags: readonly T[];
  readonly tag_groups?: readonly TagGroup[];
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

/** The tag groups there is something to choose in. */
export const choicesOf = (declared: Declared): GroupWithTags[] =>
  byGroup(declared).filter(({ tags }) => tags.length > 0);

export function unknownGroup(id: string, { tag_groups = [] }: Declared, owner: 'extension' | 'project'): string {
  const instead =
    tag_groups.length > 0 ? `, so use ${joined(idsOf(tag_groups))}` : `; this ${owner} has no tag groups, so remove it`;
  return `unknown tag group ${id}${instead}`;
}

interface Named {
  readonly id: string;
  readonly name: string;
}
/** What nothing else beside this tag or tag group can be called: its ID, and its name as one. */
const wordsFor = ({ id, name }: Named) => [id, name.toLowerCase().replaceAll(' ', '-')];

/** What is wrong with the tags and tag groups an extension or a project declares. */
export function declaredProblems(declared: Declared, owner: 'extension' | 'project'): string[] {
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

/** Its tags have to fit its type. */
export function tagProblems(type: AssetType, { tags = [] }: Asset): string[] {
  return [
    ...chosenProblems(type.extension.id, type.tags, type.choices, tags),
    ...type.tags
      .filter((tag) => tags.includes(tag.id) && !tag.types.includes(type.own))
      .map((tag) => `Tag ${tag.id} does not support type ${type.own} (only ${joined(tag.types)}), so remove it`),
  ];
}

/** Whether another one goes by the same word as one of these. */
export const isTakenBy = (rows: readonly Named[]): ((row: Named) => boolean) => {
  const taken = new Set(rows.flatMap(wordsFor));
  return (row) => wordsFor(row).some((word) => taken.has(word));
};

/** The tags of a project as one extension can show them beside its own. */
export interface ProjectTags extends Required<Declared> {
  readonly leftOut: readonly string[];
}

/**
 * What the extension already has a tag or tag group for stays its own, so one word never means two things. A tag group that
 * is left out takes its tags along.
 */
export function besideExtension(extension: Extension, project: Declared): { own: ProjectTags; notices: string[] } {
  const tagIsTaken = isTakenBy(extension.tags);
  const groupIsTaken = isTakenBy(extension.tag_groups ?? []);
  const groups = project.tag_groups ?? [];
  const tag_groups = groups.filter((group) => !groupIsTaken(group));
  const shown = new Set([TAGS.id, ...idsOf(tag_groups)]);
  const tags = project.tags.filter((tag) => !tagIsTaken(tag) && shown.has(tag.group ?? TAGS.id));
  const notice = (what: string, name: string) =>
    `${extension.name}: left out ${what} ${name} from glop/tags. ${extension.name} already has one with that ID or name, so change its ID and name.`;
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

/** What an asset has of each tag group, of its extension and of its project. */
export function tagsByGroup(
  declared: Declared,
  { tags = [], project_tags = [] }: Pick<Asset, 'tags' | 'project_tags'>,
  own?: ProjectTags,
): Record<string, string[]> {
  const chosen = [...new Set([...tags, ...project_tags.filter((id) => idsOf(own?.tags ?? []).includes(id))])];
  const together: Declared = {
    tags: [...declared.tags, ...(own?.tags ?? [])],
    tag_groups: [...(declared.tag_groups ?? []), ...(own?.tag_groups ?? [])],
  };
  return Object.fromEntries(
    byGroup(together).map(({ group, tags: all }) => [group.id, chosen.filter((id) => idsOf(all).includes(id))]),
  );
}
