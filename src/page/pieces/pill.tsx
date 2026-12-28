import { colorOf } from './colors.ts';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';

interface Props {
  name: string;
  /** The property it is a choice of, which gives all of its pills their color and icon. */
  group: { name: string; icon: IconName | undefined; color: string };
}

/** A short label from a fixed list. */
export const Pill = ({ name, group }: Props) => (
  <span
    title={`${group.name}: ${name}`}
    className={`cut-short inline-block max-w-full rounded-1 px-1 text-1 font-1 ${colorOf(group.color).pill}`}
  >
    <Icon name={group.icon ?? 'grid'} label={group.name} drawnFor={13} className="mr-1" />
    {name}
  </span>
);
