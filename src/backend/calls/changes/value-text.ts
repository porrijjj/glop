/** What is saved as a value of a property that a project or an extension adds. A command always gets it as text. */
import type { Added } from '#backend/cache/added.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Before } from '#backend/calls/does.ts';
import { forEveryone } from '#backend/files/guide.ts';
import { fits, wrongAddress } from '#backend/rules/properties.ts';
import { allBrought } from '#backend/rules/whole-ids.ts';
import { choose, type Value } from './choose.ts';
import { idsIn } from './said.ts';
import { someone, userIn } from './signed.ts';

const MOMENT = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:\d{2})?$/iu;

/** Without a time zone it is the time of this computer. */
function momentOf(text: string): string {
  const [, day = '', clock, zone = ''] = MOMENT.exec(text.trim()) ?? [];
  const at = new Date(`${day}T${clock}${zone.toUpperCase()}`);
  // A day that a month doesn't have would become one of the next month
  return fits({ kind: 'date' }, day) && !Number.isNaN(at.getTime()) ? at.toISOString() : '';
}

function userOf(now: Before, { others }: Added, called: string): string {
  if (others !== true) return userIn(now, called);
  const found = someone(now, called);
  return 'user' in found ? found.user : found.name;
}

function recordOf(now: Before, types: readonly string[], called: string): string {
  const [id = called] = idsIn(now, [called], ...types);
  const { guides } = now.setup;
  if (forEveryone(guides).includes(id))
    throw new Refused(
      `Every agent already gets ${guides.find((one) => one.id === id)?.name ?? id} from glopper guide. Choose a guide for the agent's own work`,
    );
  return id;
}

/** What a sentence says of the kinds whose name alone doesn't tell how to write a value. */
const NEEDS: Partial<Record<Added['kind'], string>> = {
  share: 'number from 0 to 1',
  date: 'date (such as 2026-03-12)',
  'date-time': 'date and time (such as 2026-03-12 20:00)',
};

/** It has the ID of a choice, a user or a record, however somebody names it. */
export function valueOf(now: Before, property: Added, value: Value): Value {
  const { name, kind, choices = [], of = [], grows } = property;
  const text = String(value);
  if (kind === 'choice' && choices !== 'any') {
    // Nobody has to say which extension a choice is from while only one has it
    const [own, ...others] = grows ? allBrought(choices, text) : [];
    return (own && others.length === 0 ? own : choose(choices, text, `a value of ${name}`)).id;
  }
  if (kind === 'record') return recordOf(now, of, text);
  if (kind === 'user' && text.trim() !== '') return userOf(now, property, text);
  const isNumber = (kind === 'number' || kind === 'share') && text.trim() !== '';
  const saved = isNumber ? Number(value) : kind === 'date-time' ? momentOf(text) : text;
  if (fits(property, saved)) return saved;
  throw new Refused(
    kind === 'link' ? `${name}: ${wrongAddress(text)}` : `${name} requires a ${NEEDS[kind] ?? kind}, not ${value}`,
  );
}
