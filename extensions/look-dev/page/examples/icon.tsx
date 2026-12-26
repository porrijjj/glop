import { Icon, type IconName, iconName, isGroupIcon } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

const All = ({ names, size }: { names: readonly IconName[]; size: 2 | 3 }) => (
  <ul className="icons">
    {names.map((name) => (
      <li key={name}>
        <Icon name={name} size={size} className="strong-icon" />
        {name}
      </li>
    ))}
  </ul>
);

export default [
  {
    name: 'Icons',
    about:
      'Each icon has one consistent meaning across the dashboard. Tabs and menus pair icons with labels, while buttons can show icons alone. Names shown below are used in project configuration.',
    shown: <All names={iconName.options.filter((name) => !isGroupIcon(name))} size={3} />,
  },
  {
    name: 'Pill group icons',
    about: 'Designed at 13 px for pill groups. Each group sets its own icon.',
    shown: <All names={iconName.options.filter(isGroupIcon)} size={2} />,
  },
] satisfies Topic[];
