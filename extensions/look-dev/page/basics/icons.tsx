import { use } from 'react';
import { BroughtIcons, chosenIcon, Icon, type IconName, anyIcon, iconName, plainIcon } from '#page/for-pieces.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

/** Those that a group of pills can have. */
const PILLS: readonly IconName[] = [...chosenIcon.options, ...plainIcon.options];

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
  const brought = Object.keys(use(BroughtIcons)).map((name) => anyIcon.parse(name));
  return (
    <Topic
      name="Icons"
      about="Shared icon set where each icon carries one meaning. Extensions and projects reference icons by these names."
    >
      <Example name="UI icons" wide>
        <All names={iconName.options.filter((name) => !PILLS.includes(name))} size={3} />
      </Example>
      <Example name="Pill groups" about="Simplified icons designed to stay legible at small sizes inside pills." wide>
        <All names={PILLS} size={2} />
      </Example>
      {brought.length > 0 && (
        <Example name="From extensions" about="Icons that the extensions of this project bring." wide>
          <All names={brought} size={3} />
        </Example>
      )}
    </Topic>
  );
}
