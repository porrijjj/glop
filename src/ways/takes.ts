/**
 * What the page brings: the small pictures it drew, which links it shows, the files somebody adds to a comment, and what was
 * written last. Everything else is only read.
 */
import type { IncomingMessage } from 'node:http';
import type { Here } from '#backend/calls/here.ts';
import { takeDraft } from './drafts.ts';
import { namesIn } from './names.ts';
import { takePreview } from './previews.ts';
import { takeUnsent } from './unsent.ts';
import { Websites } from './websites/websites.ts';

/** Gives whether Glopper wanted it, or what the page has to know of it then. */
type Take = (url: URL, request: IncomingMessage) => Promise<object | boolean>;

export class Takes {
  readonly #websites: Websites;
  /** By the first name in its address. */
  readonly #takes: ReadonlyMap<string, Take>;

  constructor(here: Here, find: ConstructorParameters<typeof Websites>[1]) {
    this.#websites = new Websites(here, find);
    this.#takes = new Map<string, Take>([
      ['previews', (url, request) => takePreview(here, url, request)],
      ['unsent', (url, request) => takeUnsent(here, url, request)],
      ['drafts', (_, request) => takeDraft(here, request)],
      ['websites', (url) => this.#websites.look(namesIn(url)[0] ?? '', url.searchParams.get('link') ?? '')],
    ]);
  }

  /** Only a page of Glopper itself can bring something. */
  isAllowed = ({ method, headers }: IncomingMessage, pathname: string): boolean =>
    method === 'PUT' && headers.origin !== undefined && this.#takes.has(pathname.split('/')[1] ?? '');

  take: Take = async (url, request) =>
    (await this.#takes.get(url.pathname.split('/')[1] ?? '')?.(url, request)) ?? false;

  close = (): void => this.#websites.close();
}
