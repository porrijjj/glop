import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { areasOf } from '#scripts/convert/sample.ts';
import { open } from './open.ts';

/** Asks about everything in the converted project, which has something of every kind. */
export async function askedAbout(name: string) {
  const folder = open(name);
  const here = new Here([{ id: name, folder }], areasOf(name), folder);
  const asking = new Asking(here, name);
  const { wrong } = await asking.everything();
  here.close();
  const { answers, read } = asking;
  return { answers, read, wrong };
}
