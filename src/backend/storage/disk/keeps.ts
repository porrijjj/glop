/** Keeps what somebody set or wrote in their own folder on this computer. */
import type { Keeps } from '#backend/files/keeps.ts';
import { changedAt, changeText, fileOf, textOf } from './texts.ts';
import { forgetUnsent, keepUnsent, unsentAt } from './unsent.ts';
import { openAt } from './opened.ts';

/** `home` is that folder. */
export const keepsOn = (home: string): Keeps => ({
  text: (name) => textOf(home, name),
  changed: (name) => changedAt(home, name),
  change: (name, work) => changeText(home, name, work),
  called: (name) => fileOf(home, name),
  keepUnsent: (id, coming) => keepUnsent(home, id, coming),
  unsent: async (ids) => {
    const all = await Promise.all(ids.map(async (id) => [id, await unsentAt(home, id)] as const));
    return new Map(all.flatMap(([id, place]) => (place === undefined ? [] : [[id, place]])));
  },
  openUnsent: async (id) => {
    const place = await unsentAt(home, id);
    return place === undefined ? null : openAt(place).catch(() => null);
  },
  forgetUnsent: (used, left) => forgetUnsent(home, used, left),
});
