/** What anybody reads who is new to Glopper or to a project. It changes nothing. */
import { triedExtensions } from '#backend/extensions/installed.ts';
import { hasOnboarding, onboardingIn } from '#backend/extensions/onboarding.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { forEveryone, guidesOf } from '#backend/files/guide.ts';
import { guidesOf as guidesOfUser } from '#backend/rules/guided.ts';
import { aboutOf, teamOf } from '#backend/storage/single.ts';

type Extensions = readonly InstalledExtension[];

/** Between two texts, since each has headings of its own. */
const LINE = '\n\n---\n\n';

/** The agents on the team with what each does, so that somebody can choose one. */
async function usersIn(project: string): Promise<string[]> {
  const { users, lost } = await teamOf(project);
  const agents = [...users.values()].filter(({ type }) => type === 'agent');
  const lines = agents.map(({ name, about }) => {
    const does = about === null ? '' : `: ${about.trim().replaceAll(/\s*\n\s*/gu, ' ')}`;
    return `- \`${name}\`${does}`;
  });
  return [
    ...(lines.length > 0 ? [['Choose the user for your role:', '', ...lines].join('\n')] : []),
    ...lost.map(({ place, why }) => `Notice: ${place}: ${why}`),
  ];
}

/** What a project adds to what everybody reads. */
async function partsOf(project: string, home: string): Promise<string[]> {
  const { extensions: used, whyOther } = await aboutOf(project);
  if (whyOther !== undefined) return [`Notice: ${whyOther}`]; // or each of its files would say it
  const { extensions, why } = triedExtensions(home);
  const all = used.flatMap((id) => {
    const extension = extensions.find((one) => one.id === id);
    return extension
      ? onboardingIn(extension.folder)
      : [`Notice: Extension ${id} is not installed. Run glopper install`];
  });
  return why === undefined ? all : [`Notice: ${why}`];
}

/** `folder` has what Glopper says of itself. Then come the users of the project, and what each extension says that it uses. */
export async function onboard(
  home: string,
  { folder, own }: { readonly folder: string; readonly own: Extensions },
  project: string | undefined,
): Promise<string> {
  const ours = own.flatMap((one) => onboardingIn(one.folder));
  const [users, parts] =
    project === undefined ? [[], []] : await Promise.all([usersIn(project), partsOf(project, home)]);
  return [...onboardingIn(folder), ...users, ...ours, ...parts].join(LINE);
}

/** The extensions of a project that bring guides for its users while nobody on the team has any of them. Only their onboarding says whom they need. */
export async function withoutUser(project: string, used: Extensions): Promise<string[]> {
  const asking = used.flatMap((one) => {
    const guides = guidesOf(one);
    const shared = forEveryone(guides);
    const own = guides.map(({ id }) => id).filter((id) => !shared.includes(id));
    return own.length > 0 && hasOnboarding(one.folder) ? [{ name: one.name, guides: own }] : [];
  });
  if (asking.length === 0) return [];
  const { users, lost } = await teamOf(project);
  if (lost.length > 0) return []; // any of those can have one
  const given = new Set(Array.from(users.values(), guidesOfUser).flat());
  return asking
    .filter(({ guides }) => guides.every((id) => !given.has(id)))
    .map(
      ({ name }) =>
        `Notice: Nobody on the team has a guide from ${name} yet. Run glopper onboard to see which users it needs`,
    );
}
