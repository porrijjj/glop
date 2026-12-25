/** Sounds. */
import { z } from 'zod';
import type { FileType } from '#backend/files/file-type.ts';
import { measure } from './loudness.ts';

const seconds = z.number().nonnegative();
/** A moment or a stretch. */
const place = z.strictObject({ time: seconds, until: seconds.exactOptional() });

const clock = (time: number) => `${Math.floor(time / 60)}:${(time % 60).toFixed(2).padStart(5, '0')}`;

export default {
  name: 'Sound',
  icon: 'sound',
  endings: { '.wav': {}, '.mp3': {}, '.ogg': {}, '.flac': {}, '.m4a': {} },
  linked: true,
  cover: true,
  version: 1,
  measure,
  spot: (spot) => {
    const { time, until } = place.parse(spot);
    return `at ${clock(time)}${until === undefined ? '' : ` to ${clock(until)}`}`;
  },
} satisfies Omit<FileType, 'id'>;
