/** The commands there are: every call that has a text to answer with. */
import { START } from '#backend/calls/at-home.ts';
import { calls } from '#calls/list.ts';
import { says } from './says/list.ts';
import { Mistyped } from './command/mistyped.ts';
import { commandFor } from './command/options.ts';

export type Name = keyof typeof calls;

const isCommand = (name: string): name is Name =>
  name in calls && Object.entries(says).some(([one, text]) => one === name && text !== null);

export const commands = Object.fromEntries(Object.entries(calls).filter(([name]) => isCommand(name)));

/** The one somebody typed. */
export function callNamed(typed: string) {
  const name = Object.keys(commands).find((one) => commandFor(one) === typed);
  if (name !== undefined && isCommand(name)) return [name, calls[name]] as const;
  throw new Mistyped(`Unknown command: ${typed}. Run glopper help for available commands.\n${START}`);
}
