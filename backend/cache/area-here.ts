/** The area of an asset as it is on this computer, also while nobody here can use the extension that brings it. */
import { type AssetTypes, assetTypesOf } from '#backend/rules/asset-type.ts';
import { besideArea, type ProjectTags } from '#backend/rules/tags.ts';
import type { BroughtArea, WantedHere } from './wanted.ts';

/** An area with the tags that the project adds to it. */
export interface AreaHere {
  readonly area: BroughtArea;
  /** With everything that fits each. */
  readonly types: AssetTypes;
  readonly tags: ProjectTags;
  /** Why nobody can change its assets, one sentence each. */
  readonly problems: readonly string[];
  /** Set while nobody can use its extension: why nobody knows where its assets stand. Then it has a name and no rules. */
  readonly unknown?: string;
}

const whyFixed =
  ({ name }: Pick<BroughtArea, 'name'>) =>
  (why: string) =>
    `Cannot change assets of ${name} until this is fixed: ${why}`;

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

const NO_TYPES: AssetTypes = new Map();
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
    const unknown = `Status is unavailable while extension ${name} can't be used`;
    const { own: all } = besideArea(own, tags);
    return {
      here: { area: own, types: NO_TYPES, tags: all, problems: [whyFixed(own)(why ?? unknown)], unknown },
      notices: [],
    };
  }
  const { own, notices } = besideArea(area, tags);
  return { here: { area, types: assetTypesOf(area), tags: own, problems: problems.map(whyFixed(area)) }, notices };
}

/** That of an asset whose extension the project doesn't even need. */
export function strange(id: string): AreaHere {
  const unknown = `This project has no extension with the area ${id}. Install the one that brings it with glop install`;
  return { area: withoutRules(id, id), types: NO_TYPES, tags: NO_TAGS, problems: [unknown], unknown };
}
