/** In small, a page that opens on its own website. */
import type { Cover } from '#calls/shapes/files.ts';
import { smallPlaces, Thumb } from '#page/pieces/thumb.tsx';
import { Website } from '#page/pieces/website.tsx';
import type { Kind } from './absent-of.ts';

export const WebsiteCover = ({ file, ...kind }: Kind & { file: Cover }) => (
  <Thumb {...kind} preview={null} instead={<Website file={file} small={!smallPlaces[kind.place].hasRoom} />} />
);
