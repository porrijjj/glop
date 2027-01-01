/** The color and the icon that all pills of one property share, so it looks the same on every page. */
import { chosenIcon, type IconName, plainIcon } from '#calls/shapes/icons.ts';

export interface Look {
  readonly icon: IconName;
  readonly color: string;
}

/** A property that is shown as pills. It can name its own icon and color. */
interface Group extends Partial<Look> {
  readonly id: string;
  readonly name: string;
}

export const COLORS = ['violet', 'teal', 'pink', 'olive', 'orchid', 'cyan', 'indigo', 'lime'] as const;
/** Of labels that extensions and the project add, and that one record can have several of, so they stay quiet beside everything else. */
export const PLAIN = 'gray';
/** By the property. The same in every project, so no other group gets one while there are enough, not even where these aren't shown. */
export const OWN = {
  stage: 'violet',
  needed: 'teal',
  // No card has both
  'file-type': 'pink',
  method: 'pink',
  'applies-to': 'lime',
} as const;
const COLOR_OF: ReadonlyMap<string, string> = new Map(Object.entries(OWN));
export const ownColorOf = (property: string): string | undefined => COLOR_OF.get(property);
/** For a property that names none: the plain ones first. */
const ICONS: readonly IconName[] = [...plainIcon.options, ...chosenIcon.options.toReversed()];

/** All colors, starting at the one that a name always gets while it is free. */
function colorsFor(name: string): string[] {
  let from = 0;
  for (const letter of name.toLowerCase()) from = (from * 31 + (letter.codePointAt(0) ?? 0)) % 9973;
  const first = from % COLORS.length;
  return [...COLORS.slice(first), ...COLORS.slice(0, first)];
}

/** For a property that no card shows. One of the same name looks the same, and any other has nothing to differ from. */
export function lookBeside({ name, icon }: Omit<Group, 'id'>, others: readonly Group[]): Partial<Look> {
  const same = others.find((other) => other.name.toLowerCase() === name.toLowerCase());
  const own = icon ?? same?.icon;
  return { ...(own !== undefined && { icon: own }), color: same?.color ?? colorsFor(name)[0] ?? PLAIN };
}

const byName = (one: Group, other: Group) => (one.name.toLowerCase() < other.name.toLowerCase() ? -1 : 1);

/**
 * `cards` has the IDs of the properties one record can show together, for every kind of record. As long as there are enough,
 * no two of those get the same color or icon. A property on many cards has the most others to differ from, so it goes first.
 */
export function looksOf(groups: readonly Group[], cards: readonly (readonly string[])[]): ReadonlyMap<string, Look> {
  const near = new Map(groups.map(({ id }) => [id, cards.filter((card) => card.includes(id))]));
  const places = ({ id }: Group) => near.get(id)?.length ?? 0;
  const inOrder = groups.toSorted(byName).toSorted((a, b) => places(b) - places(a));
  const beside = ({ id }: Group, given: ReadonlyMap<string, string>) =>
    new Set((near.get(id) ?? []).flat().map((other) => given.get(other)));

  const icons = new Map<string, IconName>();
  const isOwn = ({ icon }: Group) => icon !== undefined;
  for (const group of [...inOrder.filter(isOwn), ...inOrder.filter((one) => !isOwn(one))]) {
    const taken = beside(group, icons);
    const wanted = group.icon === undefined ? ICONS : [group.icon, ...ICONS];
    icons.set(group.id, wanted.find((icon) => !taken.has(icon)) ?? 'diamond');
  }

  const colors = new Map(groups.flatMap(({ id, color }) => (color === undefined ? [] : [[id, color] as const])));
  for (const group of inOrder.filter(({ color }) => color === undefined)) {
    const [used, taken] = [new Set([PLAIN, ...Object.values(OWN), ...colors.values()]), beside(group, colors)];
    const wanted = colorsFor(group.name);
    const free = wanted.find((color) => !used.has(color)) ?? wanted.find((color) => !taken.has(color));
    colors.set(group.id, free ?? wanted[0] ?? PLAIN);
  }
  return new Map(groups.map(({ id }) => [id, { icon: icons.get(id) ?? 'diamond', color: colors.get(id) ?? PLAIN }]));
}
