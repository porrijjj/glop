/** What follows from what a record is for its files. */
import { stagedEvent, type SavedStagedEvent, type SavedTaskEvent, taskEvent } from './events.ts';
import { isStaged, type StagedWork, type Typed, type Work } from './formats.ts';
import type { Format } from './json.ts';

export type EventOf<Text extends Work> = Text extends StagedWork ? SavedStagedEvent : SavedTaskEvent;
export type AnyEvent = SavedStagedEvent | SavedTaskEvent;

/** What can happen to it. */
export const eventOf = (text: Typed): Format<AnyEvent> => (isStaged(text) ? stagedEvent : taskEvent);
