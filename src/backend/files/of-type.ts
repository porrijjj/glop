/** What follows from the type of a record for its files. */
import { z } from 'zod';
import { hasStages } from '#backend/rules/work.ts';
import { stagedEvent, type SavedStagedEvent, type SavedTaskEvent, taskEvent } from './events.ts';
import type { StagedWork, Work } from './formats.ts';
import type { Format } from './json.ts';

export type EventOf<Text extends Work> = Text extends StagedWork ? SavedStagedEvent : SavedTaskEvent;
export type AnyEvent = SavedStagedEvent | SavedTaskEvent;

/** What the text of a record says it is, whatever else is in there. */
export const typed = { says: z.looseObject({ type: z.string() }) };

/** What can happen to it. */
export const eventOf = (type: string): Format<AnyEvent> => (hasStages(type) ? stagedEvent : taskEvent);

/** Whether its files can be in a folder of the project. */
export const canHaveFolder = hasStages;
