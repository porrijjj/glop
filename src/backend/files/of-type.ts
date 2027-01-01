/** What follows from what a record is for its files. */
import { stagedEvent, type SavedStagedEvent, type SavedByHandEvent, byHandEvent } from './events.ts';
import { isStaged, type StagedWork, type Typed, type Work } from './formats.ts';
import type { Format } from './json.ts';

export type EventOf<Text extends Work> = Text extends StagedWork ? SavedStagedEvent : SavedByHandEvent;
export type AnyEvent = SavedStagedEvent | SavedByHandEvent;

/** What can happen to it. */
export const eventOf = (text: Typed): Format<AnyEvent> => (isStaged(text) ? stagedEvent : byHandEvent);
