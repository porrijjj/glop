import type { Refused } from '#backend/calls/refusal.ts';
import type { AnyCall } from '#calls/call.ts';
import { commandFor, nameOf, optionsOf } from './options.ts';

/** Why a call was refused, with how to type what it needs. */
export function worded({ typed: message, field }: Refused, name: string, call: AnyCall): string {
  if (field === undefined) return message;
  if (field !== call.others) return `${message}, with ${nameOf(field)}${field === 'by' ? ' or GLOPPER_BY' : ''}`;
  // It took any other option for one of these, so it can also be one that is spelled wrong
  const options = optionsOf(call).named.filter((one) => one.field !== field);
  return `${message}\nValid options for glopper ${commandFor(name)}: ${options.map((one) => nameOf(one.field)).join(', ')}`;
}
