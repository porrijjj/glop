import { Asking } from '#backend/calls/ask-all.ts';
import { finding } from '#backend/extensions/file-types.ts';
import { Here } from '#backend/calls/here.ts';
import { own } from '#scripts/own.ts';
import { installedOf, open } from './open.ts';

/** Asks about everything in the project, which has something of every kind. */
export async function askedAbout() {
  const folder = open();
  const installed = { ...finding(folder, own)(), ...installedOf() };
  const here = new Here([{ id: 'project', folder }], () => installed, folder);
  const asking = new Asking(here, 'project');
  const { wrong } = await asking.everything();
  here.close();
  const { answers, read } = asking;
  return { answers, read, wrong };
}
