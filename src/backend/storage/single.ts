/** Asks for a few files of a project, for whoever wants to know no more of it than they say. */
import { type About, aboutIn, propertiesIn } from '#backend/files/in-any.ts';
import type { Files } from '#backend/files/look.ts';
import { guidesIn } from '#backend/files/own-guides.ts';
import { GUIDES, HOME, PROJECT, PROPERTIES, SETTINGS, TEAM } from '#backend/files/places.ts';
import { notOpen, unread } from '#backend/files/problems.ts';
import { readShared, type Shared } from '#backend/files/read.ts';
import { type Team, teamFiles, teamIn } from '#backend/files/team.ts';
import { storageOf } from './storage-of.ts';

type Texts = Pick<Files, 'text'>;

/** Each of these files that nobody can read fails once somebody asks for its text. `shut` are more of those, with the code for why. */
async function filesAt(folder: string, places: readonly string[], shut?: Files['shut']): Promise<Texts> {
  const texts = await storageOf(folder).texts(places);
  return {
    text: (place) => {
      const text = texts.get(place) ?? { code: shut?.get(place) ?? 'ENOENT' };
      if (typeof text === 'string') return text;
      throw unread(place, text.code);
    },
  };
}

/** What the project in this folder says of itself. */
export const aboutOf = async (folder: string): Promise<About> => aboutIn(await filesAt(folder, [PROJECT]));

/** The properties that it adds to records. */
export const propertiesOf = async (folder: string): Promise<ReturnType<typeof propertiesIn>> =>
  propertiesIn(await filesAt(folder, [PROPERTIES]));

/** Who is on its team. */
export async function teamOf(folder: string): Promise<Team> {
  const inside = await storageOf(folder).inside([TEAM]);
  const names = inside.get(TEAM) ?? [];
  if ('code' in names) return { users: new Map(), lost: [{ place: TEAM, why: notOpen(names.code) }] };
  const all = teamFiles(names);
  return teamIn(all, await filesAt(folder, all));
}

/** The same for a file that can be missing. None for one behind a link too, since that can be of anybody. */
async function fileAt(folder: string, place: string): Promise<Texts | undefined> {
  const now = await storageOf(folder).now(new Map([[place, false]]));
  if (now?.shut.has(place) === true) return filesAt(folder, [], now.shut);
  return now?.files.has(place) === true ? filesAt(folder, [place]) : undefined;
}

/** What its settings say, without who is on its team. */
export async function settingsOf(folder: string): Promise<Omit<Shared, 'users'>> {
  const now = await storageOf(folder).now(new Map(Object.values(SETTINGS).map((place) => [place, false])));
  const { files: places, shut } = now ?? { files: new Map<string, never>(), shut: new Map<string, string>() };
  return readShared({ places, shut, ...(await filesAt(folder, [...places.keys()], shut)) }).value;
}

/** The guides that it brings, and how to read the text of each. */
export async function guidesOf(folder: string) {
  const textAt = async (file: string): Promise<string | undefined> => {
    const place = `${HOME}/${file}`;
    return (await fileAt(folder, place))?.text(place);
  };
  return { ...guidesIn(folder, await fileAt(folder, GUIDES)), textAt };
}
