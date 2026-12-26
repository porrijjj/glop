/** Keeps an older glop away from files that only a newer one understands. */
import { z } from 'zod';
import own from '#package.json' with { type: 'json' };
import { parsed, Unreadable } from './json.ts';
import { version } from './pieces.ts';

/** The oldest glop that can read everything this one writes. It rises with whatever an older one would refuse or misread. */
export const OLDEST = '0.0.0';

export const isOlder = (one: string, other: string) => one.localeCompare(other, 'en', { numeric: true }) < 0;

/** Only this field, since a newer glop can have changed every other one. */
const NEEDS = z.looseObject({ glop: version });

/** This one. */
export const VERSION = own.version;
export const isNewerThan = (other: string): boolean => isOlder(other, VERSION);

type Text = () => string;

/** What a project.json asks for. None when nobody can read it, which is said where it is read as a whole. */
function needed(text: Text): string | undefined {
  try {
    return NEEDS.safeParse(parsed(text())).data?.glop;
  } catch (error) {
    if (error instanceof Unreadable || (error instanceof Error && 'code' in error)) return undefined;
    throw error;
  }
}

/** Why this glop can't use a project, by the text of its project.json. */
export function whyTooOld(text: Text): string | undefined {
  const needs = needed(text);
  return needs !== undefined && isOlder(VERSION, needs)
    ? `This project requires glop ${needs} or newer (current: ${VERSION}). Update glop first`
    : undefined;
}

/** Whether an older glop could still open the project, and would misread what this one writes. */
export const isBehind = (text: Text): boolean => isOlder(needed(text) ?? OLDEST, OLDEST);
