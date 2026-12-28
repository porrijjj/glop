/** What follows from the type of a record for its files. */
import { z } from 'zod';
import { hasStages } from '#backend/rules/work.ts';
import { assetEvent, type SavedAssetEvent, type SavedTaskEvent, taskEvent } from './events.ts';
import type { Asset, Work } from './formats.ts';
import type { Format } from './json.ts';

export type EventOf<Text extends Work> = Text extends Asset ? SavedAssetEvent : SavedTaskEvent;
export type AnyEvent = SavedAssetEvent | SavedTaskEvent;

/** What the text of a record says it is, whatever else is in there. */
export const typed = { says: z.looseObject({ type: z.string() }) };

/** What can happen to it. */
export const eventOf = (type: string): Format<AnyEvent> => (hasStages(type) ? assetEvent : taskEvent);

/** Whether its files can be in a folder of the project. */
export const canHaveFolder = hasStages;
