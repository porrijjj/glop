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
    <Topic
      name="Icons"
      about="Shared icon set where each icon carries one meaning. Extensions and projects reference icons by these names."
    >
      <Example name="UI icons" wide>
        <All names={iconName.options.filter((name) => !isGroupIcon(name))} size={3} />
      </Example>
      <Example name="Pill groups" about="Simplified icons designed to stay legible at small sizes inside pills." wide>
        <All names={iconName.options.filter(isGroupIcon)} size={2} />
      </Example>
    </Topic>
  );
}
