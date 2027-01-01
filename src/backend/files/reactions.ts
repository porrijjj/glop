/** The emoji that everybody has on each comment, once every one that somebody took back is gone. */
import { asEmoji, type Reaction } from '#backend/rules/reactions.ts';
import type { SavedByHandEvent } from './events.ts';
import { calledOf } from './who.ts';

type Reacted = Extract<SavedByHandEvent, { what: 'reacted' | 'reaction deleted' }>;

export class Reactions {
  readonly #all = new Map<string, Map<string, Set<string>>>();

  add({ what, comment, emoji: said, who }: Reacted): void {
    const emoji = asEmoji(said);
    const own = this.#all.get(comment) ?? new Map<string, Set<string>>();
    const by = own.get(emoji) ?? new Set();
    if (what === 'reacted') by.add(calledOf(who));
    else by.delete(calledOf(who));
    // One that nobody has any more stands last when somebody chooses it again
    if (by.size > 0) own.set(emoji, by);
    else own.delete(emoji);
    this.#all.set(comment, own);
  }

  of = (comment: string): Reaction[] =>
    Array.from(this.#all.get(comment) ?? [], ([emoji, by]) => ({ emoji, by: [...by] }));
}
