import { Asking } from '#backend/calls/ask-all.ts';
import { finding } from '#backend/extensions/file-types.ts';
import { Here } from '#backend/calls/here.ts';
import { installedOf } from '#scripts/convert/sample.ts';
import { own } from '#scripts/own.ts';
import { open } from './open.ts';

/** Asks about everything in the converted project, which has something of every kind. */
export async function askedAbout(name: string) {
  const folder = open(name);
  const installed = { extensions: installedOf(name), types: finding(folder, own)().types };
  const here = new Here([{ id: name, folder }], () => installed, folder);
  const asking = new Asking(here, name);
  const { wrong } = await asking.everything();
  here.close();
  const { answers, read } = asking;
  return { answers, read, wrong };
}
