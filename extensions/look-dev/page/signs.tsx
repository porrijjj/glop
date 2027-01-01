/** All icons by their names, and how large an emoji is beside words. */
import { use } from 'react';
import {
  anyIcon,
  BroughtIcons,
  chosenIcon,
  Emoji,
  Icon,
  type IconName,
  iconName,
  plainIcon,
} from '#page/for-pieces.ts';
import { Block, Rules } from './part.tsx';

/** Those that a group of pills can have. */
const PILLS: readonly IconName[] = [...chosenIcon.options, ...plainIcon.options];
const PAGE = iconName.options.filter((name) => !PILLS.includes(name));

const All = ({ names, size }: { names: readonly IconName[]; size: 2 | 3 }) => (
  <ul className="icons">
    {names.map((name) => (
      <li key={name}>
        <Icon name={name} size={size} />
        {name}
      </li>
    ))}
  </ul>
);

export function IconStyle() {
  const brought = Object.keys(use(BroughtIcons)).map((name) => anyIcon.parse(name));
  return (
    <>
      <Block name="UI icons">
        <All names={PAGE} size={3} />
      </Block>
      <Block name="Pill icons">
        <All names={PILLS} size={2} />
      </Block>
      {brought.length > 0 && (
        <Block name="From extensions">
          <All names={brought} size={3} />
        </Block>
      )}
      <Rules
        of={[
          'An icon beside text matches the line height; only the leading icon in a row is larger.',
          'Never move an icon by hand to align it; it centers on the line automatically.',
        ]}
      />
    </>
  );
}

export const EmojiStyle = () => (
  <Block name="Examples">
    <p className="side-by-side wide-gaps">
      <Emoji>👍</Emoji>
      <Emoji>👀</Emoji>
      <Emoji>✅</Emoji>
      <Emoji size={3}>🥳</Emoji>
    </p>
  </Block>
);
