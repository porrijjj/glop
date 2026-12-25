/** The area of an asset as it is on this computer, also while nobody here can use the extension that brings it. */
import { besideArea, type ProjectTags } from '#backend/rules/tags.ts';
import type { BroughtArea, WantedHere } from './wanted.ts';

/** An area with the tags that the project adds to it. */
export interface AreaHere {
  readonly area: BroughtArea;
  readonly tags: ProjectTags;
  /** Why nobody can change its assets, one sentence each. */
  readonly problems: readonly string[];
  /** Set while nobody can use its extension: why nobody knows where its assets stand. Then it has a name and no rules. */
  readonly unknown?: string;
}

const whyFixed =
  ({ name }: Pick<BroughtArea, 'name'>) =>
  (why: string) =>
    `Nobody can change an asset of ${name} until this is corrected: ${why}`;

const withoutRules = (id: string, name: string): BroughtArea => ({
  id,
  name,
  icon: 'shapes',
  types: [],
  stages: [],
  tags: [],
  validations: [],
  tools: [],
  approval: { by: ['person'], open_results: 'block' },
});

const NO_TAGS: ProjectTags = { tags: [], tag_groups: [], leftOut: [] };

/** That of an extension the project needs, with what it leaves out of the project's tags. None when it brings no area. */
export function areaOfWanted(
  { id, found, why }: WantedHere,
  tags: Parameters<typeof besideArea>[1],
): { readonly here: AreaHere; readonly notices: readonly string[] } | undefined {
  const { area, name = id, version, problems = [] } = found ?? {};
  // Without a version nobody could read it, so it can be one with an area
  if (!area && version !== undefined) return undefined;
  if (!area || why !== undefined) {
    const own = withoutRules(id, name);
    const unknown = `Nobody knows where it stands while the extension ${name} can't be used here`;
    const { own: all } = besideArea(own, tags);
    return { here: { area: own, tags: all, problems: [whyFixed(own)(why ?? unknown)], unknown }, notices: [] };
  }
  const { own, notices } = besideArea(area, tags);
  return { here: { area, tags: own, problems: problems.map(whyFixed(area)) }, notices };
}

/** That of an asset whose extension the project doesn't even need. */
export function strange(id: string): AreaHere {
  const unknown = `This project has no extension with the area ${id}. Install the one that brings it with glop install`;
  return { area: withoutRules(id, id), tags: NO_TAGS, problems: [unknown], unknown };
}
