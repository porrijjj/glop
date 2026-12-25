/** Videos. */
import { z } from 'zod';
import type { FileType } from '#backend/files/file-type.ts';
import { measure } from './size.ts';

const seconds = z.number().nonnegative();
const share = z.number().min(0).max(1);
/** A moment or a stretch, and maybe a place on the picture then: left, top, width and height, each as a share of it. */
const place = z.strictObject({
  time: seconds,
  until: seconds.exactOptional(),
  box: z.tuple([share, share, share, share]).exactOptional(),
});

const clock = (time: number) => `${Math.floor(time / 60)}:${(time % 60).toFixed(2).padStart(5, '0')}`;
const percent = (part: number) => `${Math.round(part * 100)}%`;

export default {
  name: 'Video',
  icon: 'play',
  endings: { '.mp4': {}, '.webm': {}, '.mov': {} },
  linked: true,
  cover: true,
  version: 1,
  measure,
  spot: (spot) => {
    const { time, until, box } = place.parse(spot);
    const when = `at ${clock(time)}${until === undefined ? '' : ` to ${clock(until)}`}`;
    if (!box) return when;
    const [x, y, wide, tall] = box;
    const size = wide > 0 || tall > 0 ? `, ${percent(wide)} wide and ${percent(tall)} tall` : '';
    return `${when}, ${percent(x)} across and ${percent(y)} down${size}`;
  },
} satisfies Omit<FileType, 'id'>;
