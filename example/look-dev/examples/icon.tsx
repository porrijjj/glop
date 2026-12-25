import { type IconName, iconName } from '#calls/shapes/icons.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { isGroupIcon } from '#page/pieces/icons.ts';
import type { Topic } from '#example/look-dev/topic.tsx';

const All = ({ names, size }: { names: readonly IconName[]; size: 2 | 3 }) => (
  <ul className="flex flex-wrap gap-x-1 gap-y-3">
    {names.map((name) => (
      <li key={name} className="grid w-sample justify-items-center gap-2 text-center text-1 text-soft">
        <Icon name={name} size={size} className="text-ink" />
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
