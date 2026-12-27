import { Icon, type IconName, iconName, isGroupIcon } from '#page/for-pieces.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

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

export default function Icons() {
  return (
    <Topic name="Icons" about="Each icon has one meaning everywhere. Extensions and projects use them by these names.">
      <Example name="Actions, types, and views" wide>
        <All names={iconName.options.filter((name) => !isGroupIcon(name))} size={3} />
      </Example>
      <Example name="Pill groups" about="Drawn for the small size inside a pill." wide>
        <All names={iconName.options.filter(isGroupIcon)} size={2} />
      </Example>
    </Topic>
  );
}
