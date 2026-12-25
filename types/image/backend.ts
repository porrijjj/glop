/** Pictures. */
import { z } from 'zod';
import type { FileType } from '#backend/files/file-type.ts';
import { measure } from './size.ts';

const share = z.number().min(0).max(1);
/** Left, top, width and height, each as a share of the picture. Without a size it is one point. */
const place = z.strictObject({ box: z.tuple([share, share, share, share]) });

const percent = (part: number) => `${Math.round(part * 100)}%`;

export default {
  name: 'Image',
  icon: 'image',
  endings: {
    '.png': {},
    '.jpg': {},
    '.jpeg': {},
    '.webp': {},
    '.avif': {},
    '.svg': {},
    '.gif': { name: 'Animated GIF', moves: true },
  },
  linked: true,
  cover: true,
  version: 1,
  measure,
  spot: (spot) => {
    const [x, y, wide, tall] = place.parse(spot).box;
    const size = wide > 0 || tall > 0 ? `, ${percent(wide)} wide and ${percent(tall)} tall` : '';
    return `${percent(x)} across and ${percent(y)} down${size}`;
  },
} satisfies Omit<FileType, 'id'>;
