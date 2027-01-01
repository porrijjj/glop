/** The tab of an agent with how it works, which `glopper guide` gives it. */
import { Room } from '#page/pieces/room.tsx';
import { Kept } from './kept.tsx';
import { Text } from './linked.tsx';
import type { GivenSection } from './section-code.ts';

export const Instructions = ({ shown, known: { instructions }, place }: GivenSection & { place: string }) => (
  <Room kind="read">
    <Kept place={place} />
    <div className="text-4 leading-2">{instructions !== undefined && <Text shown={shown} text={instructions} />}</div>
  </Room>
);
