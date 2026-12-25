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
      'Each icon keeps one meaning across the page. Tabs and menus pair it with a word, and buttons can show it alone. The words here are the names a project uses for them.',
    shown: <All names={iconName.options.filter((name) => !isGroupIcon(name))} size={3} />,
  },
  {
    name: 'Icons for groups of pills',
    about: 'Drawn on the 13 pixels they are shown at. Every group names its own.',
    shown: <All names={iconName.options.filter(isGroupIcon)} size={2} />,
  },
] satisfies Topic[];
