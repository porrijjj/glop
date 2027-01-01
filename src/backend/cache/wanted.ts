/** Which extensions a project needs, and whether they are here. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import type { Project } from '#backend/files/formats.ts';
import { isInEvery } from '#backend/files/needs.ts';
import { isSameRepo, repoIn } from '#backend/files/repo.ts';
import { isOlder } from '#backend/files/version.ts';
import { inTerminal, onPage, type Sentence, within } from '#backend/rules/sentence.ts';
import { wayOut } from '#backend/rules/way-out.ts';

export type Wanted = Project['extensions'][number];

export interface AllInstalled {
  /** Those that come with Glopper too, which a project can also list. */
  readonly extensions: readonly InstalledExtension[];
  /**
   * Why nobody can tell what somebody installed. Then only those that come with Glopper are here, and everything else
   * works.
   */
  readonly whyUnknown?: string;
}

/** Why nobody can get one, on the page. */
export const NO_ADDRESS = `This project doesn’t include a download link for this extension. ${onPage(wayOut.ask)}`;

/** Only an address that belongs to the project is the same for everybody. */
const notInstalled = (id: string, from?: string) =>
  from === undefined
    ? within(
        wayOut.ask,
        (way) => `Extension ${id} isn’t installed, and this project doesn’t include a download link for it. ${way}`,
      )
    : within(wayOut.install(id), (way) => `Extension ${id} isn’t installed. ${way}`);

const short = (repo: string) => repo.replace('https://', '');

/** The repo of the project and the one that somebody has it from, when these are two. Then it is another extension. */
function twoRepos({ from }: Wanted, { origin }: InstalledExtension) {
  const its = repoIn(from);
  return its === undefined || typeof origin === 'string' || isSameRepo(its, origin.repo)
    ? undefined
    : { its: short(its), own: short(origin.repo) };
}

/** What everybody has to know who has the one of another repo. While it is new enough, it stops nobody. */
function whyOther(wanted: Wanted, found: InstalledExtension | undefined): Sentence | undefined {
  const two = found && twoRepos(wanted, found);
  return (
    two &&
    within(
      wayOut.takeOther(wanted.id),
      (way) => `This project expects ${found.name} from ${two.its}, but yours is from ${two.own}. ${way}`,
    )
  );
}

/** How to get another one than the one here, whose format is too old, while the project names none that is newer. */
function wayToNewest({ from }: Wanted, { name, origin }: InstalledExtension): Sentence {
  const own = typeof origin === 'object' ? origin.repo : undefined;
  const repo = repoIn(from) ?? own;
  if (repo === undefined) return wayOut.askForAnother(name);
  const typed = wayOut.newest(repo, own === undefined || !isSameRepo(repo, own));
  return own === undefined ? { page: onPage(wayOut.askWhoGave(name)), typed } : { ...wayOut.update, typed };
}

/** Why nobody here can use an extension of the project. None for one that is fine. */
function whyNot(
  wanted: Wanted,
  found: InstalledExtension | undefined,
  whyUnknown: string | undefined,
): Sentence | undefined {
  const { id, version, from } = wanted;
  if (!found) return whyUnknown ?? notInstalled(id, from);
  const { name, why, version: own, origin, isOutdated } = found;
  const update = typeof origin === 'object' ? wayOut.update : wayOut.askWhoGave(name);
  if (why !== undefined && isOutdated) {
    const isNewer = from !== undefined && own !== undefined && isOlder(own, version);
    return within(isNewer ? update : wayToNewest(wanted, found), (way) => `${why} ${way}`);
  }
  if (why !== undefined || own === undefined) return why;
  if (!isOlder(own, version)) return undefined;
  const two = twoRepos(wanted, found);
  if (two)
    return within(
      wayOut.takeOther(id),
      (way) => `This project needs ${name} ${version} from ${two.its}, but you have ${own} from ${two.own}. ${way}`,
    );
  const needs = `This project needs ${name} ${version}, but`;
  if (origin === 'Glopper') return `${needs} Glopper comes with ${own}. ${wayOut.updateGlopper}`;
  if (from === undefined)
    return within(
      wayOut.askForNewer,
      (way) => `${needs} you have ${own}, and there is no download link for it. ${way}`,
    );
  return within(update, (way) => `${needs} you have ${own}. ${way}`);
}

/** Why nobody can use an extension that something names while the project doesn't need it. */
export const notNeeded = (id: string, { extensions, whyUnknown }: AllInstalled): Sentence =>
  extensions.some((one) => one.id === id)
    ? within(wayOut.add(id), (way) => `Extension ${id} isn’t added to this project yet. ${way}`)
    : (whyUnknown ?? notInstalled(id));

/** What to type for one that a project is missing, wherever it is. */
export const howToFix = (id: string, isHere: boolean, from: string | undefined): string =>
  isHere
    ? `Run glopper install ${id} to add it`
    : from === undefined
      ? inTerminal(notInstalled(id))
      : `Run glopper install ${id} in this project to get it from ${from}`;

/** An extension that the project needs. `why` says why nobody here can use it. */
export interface WantedHere extends Wanted {
  readonly found: InstalledExtension | undefined;
  readonly why: Sentence | undefined;
  /** Set when somebody has the one of another repo. */
  readonly whyOther: Sentence | undefined;
}

/** In the order of the project, so that it is the same on every computer. */
export function wantedOf(all: readonly Wanted[], { extensions, whyUnknown }: AllInstalled): WantedHere[] {
  const wanted = all.map((one): WantedHere => {
    const found = extensions.find(({ id }) => id === one.id);
    return { ...one, found, why: whyNot(one, found, whyUnknown), whyOther: whyOther(one, found) };
  });
  return wanted.map((one) => Object.assign({}, one, { why: whyWithNeeds(one, wanted, extensions) }));
}

/** The same once all that it needs counts as well. That is on this computer then, and never needs it in turn. */
function whyWithNeeds(
  one: WantedHere,
  wanted: readonly WantedHere[],
  extensions: AllInstalled['extensions'],
): Sentence | undefined {
  if (one.why !== undefined || !one.found) return one.why;
  for (const other of toList(one.found, extensions)) {
    const listed = wanted.find(({ id }) => id === other.id);
    const needs = `${one.found.name} needs ${other.name}`;
    if (!listed) return within(wayOut.add(other.id), (way) => `${needs}, which isn’t added to this project. ${way}`);
    if (whyWithNeeds(listed, wanted, extensions) !== undefined)
      return `${needs}, which can’t be used in this project yet.`;
  }
  return undefined;
}

/** Those that it needs and that a project has to list. */
const toList = ({ needs }: InstalledExtension, extensions: AllInstalled['extensions']) =>
  extensions.filter((one) => needs.some(({ id }) => id === one.id) && !isInEvery(one));

/** The extensions that others of the project need, and that it doesn't list. */
export const unlistedIn = (all: readonly Wanted[], { extensions }: AllInstalled): string[] =>
  extensions
    .filter(({ id }) => all.some((one) => one.id === id))
    .flatMap(({ needs }) => needs.map(({ id }) => id))
    .filter((id) => {
      const found = extensions.find((one) => one.id === id);
      return all.every((one) => one.id !== id) && !(found && isInEvery(found));
    });
