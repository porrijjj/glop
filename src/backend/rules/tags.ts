/** The tags of extensions and projects. Those of a project are only for its assets: no stage, validation or status depends on one. */
import { ownProperty } from './definitions.ts';
import { duplicates, idsOf, joined, type Named, orUse, takenBy } from './lists.ts';
import { assetProperties, extensionProperties } from './properties.ts';
import type { Asset, AssetType, Extension, GroupWithTags, Tag, TagGroup } from './shapes.ts';

/** What an extension or a project declares. */
interface Declared<T extends Tag = Tag> {
  readonly tags: readonly T[];
  readonly tag_groups?: readonly TagGroup[];
}

/** Every tag that names no group is in this one, whoever declares it. types.json says all else about it. */
const OURS = ownProperty('tags');
const TAGS: TagGroup = {
  id: OURS.id,
  name: OURS.name,
  about: '',
  ...(OURS.icon !== undefined && { icon: OURS.icon }),
  several: OURS.several?.includes('asset') === true,
};

/** The tags of each group, first those without one. */
export const byGroup = <T extends Tag>({ tags, tag_groups = [] }: Declared<T>): GroupWithTags<T>[] =>
  [TAGS, ...tag_groups].map((group) => ({ group, tags: tags.filter((tag) => (tag.group ?? TAGS.id) === group.id) }));

/** The tag groups there is something to choose in. */
export const choicesOf = (declared: Declared): GroupWithTags[] =>
  byGroup(declared).filter(({ tags }) => tags.length > 0);

export const unknownGroup = (id: string, { tag_groups = [] }: Declared): string =>
  `unknown tag group ${id}${orUse(idsOf(tag_groups), ', because this extension has no tag groups. Remove it')}`;

/** What no tag group can have, because one of Glopper's own properties has it. */
type Reserved = ReturnType<typeof takenBy>;
/** The tag groups of an extension stand beside every property that its assets, validations and tools have. */
const ofExtension = takenBy(extensionProperties);
const ofAssets = takenBy(assetProperties);
/** Those of a project are only on assets, where nobody can confuse a name with what only validations have. An ID has to be one thing everywhere. */
const ofProject: Reserved = (group) =>
  ofExtension(group).filter((what) => what === 'ID' || ofAssets(group).includes(what));

/** `fileOf` finds the file of a tag group that has one of its own, which is named after its ID. */
function reservedProblem(group: TagGroup, taken: ReturnType<Reserved>, fileOf?: (id: string) => string): string[] {
  if (taken.length === 0) return [];
  const said = taken.map((what) => `${what} ${what === 'ID' ? group.id : group.name}`).join(' and ');
  const whose = taken.includes('ID') ? 'Tag group' : `Tag group ${group.id}:`;
  const why = taken.length > 1 ? 'are reserved for built-in properties' : 'is reserved for a built-in property';
  if (!fileOf) return [`${whose} ${said} ${why}. Choose another ${taken.join(' and ')}`];
  const another = taken.map((what) => (what === 'ID' ? `rename ${fileOf(group.id)}` : 'choose another name'));
  const how = another.join(' and ');
  return [
    `${whose} ${said} ${why}, so its tags are hidden. ${how.charAt(0).toUpperCase()}${how.slice(1)} to show them`,
  ];
}

/** What is wrong with the tags and tag groups an extension declares, or a project, where each tag group has a file. */
export function declaredProblems(declared: Declared, fileOf?: (id: string) => string): string[] {
  const reserved = fileOf ? ofProject : ofExtension;
  const { tags, tag_groups = [] } = declared;
  const known = new Set(idsOf(tag_groups));
  return [
    ...duplicates(tags, 'tag'),
    ...duplicates(tag_groups, 'tag group'),
    ...tags
      .filter((tag) => tag.group !== undefined && !known.has(tag.group))
      .map((tag) => `Tag ${tag.id}: ${unknownGroup(tag.group ?? '', declared)}`),
    ...tag_groups
      .filter((group) => !tags.some((tag) => tag.group === group.id))
      .map((group) => `Tag group ${group.id} has no tags, so give it at least one or remove it`),
    ...tag_groups.flatMap((group) => reservedProblem(group, reserved(group), fileOf)),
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
          : `Unknown tag ${id}, because ${owner} has no tags. Remove it`,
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

/** Each tag with the name of its group in its own, since only those of one group stand side by side. */
const inGroups = ({ tag_groups = [] }: Declared) => {
  const names = new Map([TAGS, ...tag_groups].map(({ id, name }) => [id, name]));
  return ({ id, name, group = TAGS.id }: Tag): Named => ({ id, name: `${names.get(group) ?? group}/${name}` });
};

/** The tags of a project as one extension can show them beside its own. */
export interface ProjectTags extends Required<Declared> {
  readonly leftOut: readonly string[];
}

/**
 * What the extension already has a tag or tag group for stays its own, so nobody has to tell two apart that have the same ID
 * or the same name in one place. A tag group that is left out takes its tags along. What is wrong with the tags of the
 * project by themselves is left out too, and `declaredProblems` says it.
 */
export function besideExtension(extension: Extension, project: Declared): { own: ProjectTags; notices: string[] } {
  const isSameTag = takenBy(extension.tags.map(inGroups(extension)));
  const isSameGroup = takenBy(extension.tag_groups ?? []);
  const withGroup = inGroups(project);
  const tagIsTaken = (tag: Tag) => isSameTag(withGroup(tag)).length > 0;
  const groupIsTaken = (group: TagGroup) => isSameGroup(group).length > 0;
  const groups = project.tag_groups ?? [];
  const tag_groups = groups.filter((group) => !groupIsTaken(group) && ofProject(group).length === 0);
  const shown = new Set([TAGS.id, ...idsOf(tag_groups)]);
  const every = idsOf(project.tags);
  const tags = project.tags.filter(
    (tag, at) => every.indexOf(tag.id) === at && !tagIsTaken(tag) && shown.has(tag.group ?? TAGS.id),
  );
  const kept = new Set(idsOf(tags));
  const notice = (what: string, name: string) =>
    `${extension.name}: left out ${what} ${name} from glopper/tags. ${extension.name} already has one with that ID or name, so change its ID and name.`;
  return {
    own: { tag_groups, tags, leftOut: every.filter((id) => !kept.has(id)) },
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
