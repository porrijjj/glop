/** The tab of an agent with how it works, which `glopper guide` gives it. */
import { Markdown } from '#page/pieces/markdown.tsx';
import { Room } from '#page/pieces/room.tsx';
import { Kept } from './kept.tsx';
import type { GivenSection } from './section-code.ts';

export const Instructions = ({ known: { instructions }, place }: GivenSection & { place: string }) => (
  <Room kind="read">
    <Kept place={place} />
    <div className="text-4 leading-2">{instructions !== undefined && <Markdown text={instructions} />}</div>
  </Room>
);
