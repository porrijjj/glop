/** The files that the page shows, of projects and of extensions. */
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import type { Here } from '#backend/calls/here.ts';
import { openIn, realFolder, realOf } from '#backend/calls/open-files.ts';
import { canStart } from '#backend/calls/shown/listings.ts';
import { inInstalled, inProject, served, type Wanted } from '#backend/calls/served.ts';
import { path as inside } from '#calls/shapes/ids.ts';
import { namesIn } from './names.ts';
import { FOREVER, mediaTypeFor, send } from './send.ts';

/** One that somebody asks for by its fingerprint never becomes another, so a browser keeps it. It asks for any other each time. */
const kept = (wanted: string | null, mark: string | undefined): OutgoingHttpHeaders => ({
  ...(wanted === null ? { 'cache-control': 'private, no-cache' } : FOREVER),
  ...(mark !== undefined && { etag: `"${mark}"` }),
  // Whatever a file of a project has in it, it can't act as the page
  'content-security-policy': 'sandbox',
});

const isPlace = (place: string) => inside.safeParse(place).success && !place.includes('://');

interface How {
  /** The fingerprint it has to have. */
  readonly wanted?: string | null;
  /** In place of those for the page of Glopper. */
  readonly headers?: OutgoingHttpHeaders;
  /** In place of what its type says, which is only how the page shows it. */
  readonly mediaType?: string | undefined;
}

/**
 * Sends a file. Only one that a record lists is there. With `v`, one that has changed since isn't either, so nothing newer
 * passes for what somebody saw. Gives whether there was one.
 */
export async function sendFile(
  here: Here,
  found: Wanted,
  { wanted = null, headers: own, mediaType }: How,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<boolean> {
  const { place } = found;
  if (!isPlace(place)) return false;
  const file = await openIn(here, found);
  if (!file) return false;
  try {
    const { mark } = file;
    const known = await served(here, found, ({ bytes, changed }) => bytes === mark.size && changed === mark.changed);
    if (!known || (wanted !== null && wanted !== known.mark)) return false;
    const headers = own ?? kept(wanted, known.mark);
    if (!own && known.mark !== undefined && request.headers['if-none-match'] === headers['etag'])
      response.writeHead(304, headers).end();
    else await send(file, mediaType ?? known.mediaType ?? mediaTypeFor(place), request, response, headers);
    return true;
  } finally {
    await file.close();
  }
}

const sending =
  (find: typeof inProject) =>
  async (here: Here, url: URL, request: IncomingMessage, response: ServerResponse): Promise<boolean> => {
    const found = await find(here, namesIn(url));
    return found !== undefined && sendFile(here, found, { wanted: url.searchParams.get('v') }, request, response);
  };

/** At `/files/PROJECT/PATH?v=MARK`. */
export const sendListed = sending(inProject);
/** At `/extensions/ID/PATH?v=MARK`, for what a validation or a tool lists. */
export const sendInstalled = sending(inInstalled);

/**
 * The full path of what is at one of these addresses, as it is now. Only of one that is there and that a record lists, and of
 * the folder of a project, whose address has no path in it.
 */
export async function fileFor(here: Here, at: string): Promise<string | undefined> {
  const url = new URL(at, 'http://127.0.0.1');
  const kind = url.pathname.split('/')[1] ?? '';
  const [project = '', ...path] = namesIn(url);
  if (kind === 'files' && path.length === 0) return here.ids.includes(project) ? here.folder(project) : undefined;
  const find = new Map([
    ['files', inProject],
    ['extensions', inInstalled],
  ]).get(kind);
  const found = await find?.(here, namesIn(url));
  return found && isPlace(found.place) ? realOf(here, found) : undefined;
}

/** The same for one of a project that somebody attached with this program, or that is one itself, and where that project is. */
export async function toStart(
  here: Here,
  at: string,
  program: string | undefined,
): Promise<{ file?: string; folder?: string }> {
  const url = new URL(at, 'http://127.0.0.1');
  const found = url.pathname.startsWith('/files/') ? await inProject(here, namesIn(url)) : undefined;
  if (
    !found ||
    !isPlace(found.place) ||
    !(await here.show(found.project, (now) => canStart(now, found.place, program)))
  )
    return {};
  const file = await realOf(here, found);
  return file === undefined ? {} : { file, folder: realFolder(here, found.project) };
}
