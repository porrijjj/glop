/** The links that somebody names, each with the address that always means the same, as far as its link type knows one. */
import type { Before } from '#backend/calls/does.ts';
import { lastingOf } from '#backend/files/link-type.ts';
import { addressOf, attachedTo, isAddress } from '#backend/rules/files.ts';
import type { StepHere } from './step-called.ts';

/** One that the step has already stays as it is, since somebody can have approved it. */
export function lastingFor({ linkTypes }: Before, { step }: StepHere, named: readonly string[] = []) {
  const had = new Set(attachedTo(step).map(addressOf));
  const links = named.filter((one) => isAddress(one) && !had.has(one));
  const saved = new Map(links.map((link) => [link, lastingOf(linkTypes, link)]));
  return {
    called: (name: string): string => saved.get(name) ?? name,
    /** Those that are saved with another address. */
    others: Array.from(saved, ([from, to]) => ({ from, to })).filter(({ from, to }) => from !== to),
  };
}
