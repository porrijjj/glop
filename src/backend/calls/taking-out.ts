/** Takes an extension out of a project, or off this computer. Neither while another one there needs it. */
import { findExtensions } from '#backend/extensions/installed.ts';
import { uninstall } from '#backend/extensions/installing.ts';
import { refuseOwn } from '#backend/extensions/replacing.ts';
import * as formats from '#backend/files/formats.ts';
import { isInEvery, type Wanted } from '#backend/files/needs.ts';
import { PROJECT } from '#backend/files/places.ts';
import { within } from '#backend/rules/sentence.ts';
import { wayOut } from '#backend/rules/way-out.ts';
import type { Here } from './here.ts';
import { Refused } from './refusal.ts';

/** Refuses to take out one that another one of the project needs. */
function refuseNeededIn({ installed }: Here, others: readonly Wanted[], id: string): void {
  const all = installed.extensions;
  const own = all.find((one) => one.id === id);
  const by = all.find((one) => others.some((other) => other.id === one.id) && one.needs.some((its) => its.id === id));
  if (!by || (own && isInEvery(own))) return;
  throw new Refused(
    within(
      wayOut.leaveFirst(by),
      (way) => `${own?.name ?? id} can’t be removed from this project because ${by.name} needs it. ${way}`,
    ),
  );
}

/** From then on the project does without it. Its records stay, and are there again once it needs the extension again. */
export async function leave(here: Here, project: string, id: string): Promise<void> {
  await here.change(project, (_, all) => {
    all.edit(formats.project, PROJECT, (now) => {
      const extensions = now.extensions.filter((one) => one.id !== id);
      if (extensions.length === now.extensions.length)
        throw new Refused(`Extension ${id} is not added to this project`);
      refuseNeededIn(here, extensions, id);
      return { ...now, extensions };
    });
    return () => {};
  });
}

/** An extension on this computer by its ID. */
function calledOn(home: string, id: string) {
  const all = findExtensions(home)();
  const extension = all.find((one) => one.id === id);
  if (extension) return extension;
  const names = all.map((one) => one.id).join(', ');
  throw new Refused(`Extension ${id} is not installed${names === '' ? '' : `. Installed: ${names}`}`);
}

/** The projects that need it go on needing it, since it is still installed on the computers of others. */
export async function remove(home: string, own: Parameters<typeof refuseOwn>[0], id: string) {
  refuseOwn(own, id);
  const extension = calledOn(home, id);
  const by = findExtensions(home)().find(({ needs }) => needs.some((one) => one.id === id));
  if (by)
    throw new Refused(
      within(
        wayOut.uninstallFirst(by),
        (way) => `${extension.name} can’t be uninstalled because ${by.name} needs it. ${way}`,
      ),
    );
  return { extension, kept: (await uninstall(home, id))?.kept };
}
